"""
Campus Care AI - FastAPI Microservice
Independent Python AI engine using OpenCV, PyTorch, YOLO, CLIP, Sentence-Transformers,
Scikit-learn, NumPy, and Pillow.
"""
import logging
from contextlib import asynccontextmanager
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, File, Form, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.config import get_settings
from app.services.quality import analyze_image_quality
from app.services.vision_models import registry, NON_ITEM_YOLO_CLASSES
from app.services.matcher import rank_candidates
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("campuscare.ai")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing Campus Care AI models...")
    registry.initialize()
    logger.info("AI Service ready in mode=%s, device=%s", registry.mode, registry.device)
    yield


app = FastAPI(
    title="Campus Care AI Microservice",
    description="AI Image Validation (OpenCV + YOLO + CLIP) & Multimodal Matching Engine (CLIP + Sentence-Transformers + Scikit-learn)",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()
allowed_origins = [o.strip() for o in settings.allowed_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if allowed_origins else ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class EmbedTextRequest(BaseModel):
    title: str = ""
    description: str = ""
    category: str = ""
    color: str = ""
    brand: str = ""
    distinctiveFeatures: str = ""
    location: str = ""


class CandidateItem(BaseModel):
    id: str
    title: str = ""
    description: str = ""
    category: str = ""
    color: str = ""
    brand: str = ""
    location: str = ""
    date: Optional[str] = None
    clipEmbedding: Optional[List[float]] = None
    textEmbedding: Optional[List[float]] = None


class QueryItem(BaseModel):
    id: Optional[str] = None
    category: str = ""
    color: str = ""
    brand: str = ""
    location: str = ""
    date: Optional[str] = None
    clipEmbedding: Optional[List[float]] = None
    textEmbedding: Optional[List[float]] = None


class MatchRequest(BaseModel):
    query: QueryItem
    candidates: List[CandidateItem] = Field(default_factory=list)
    minScore: float = 0.42
    topK: int = 10


@app.get("/health")
def health_check() -> Dict[str, Any]:
    settings = get_settings()
    return {
        "status": "ok",
        "mode": registry.mode,
        "device": registry.device,
        "models": {
            "yolo": registry.yolo_model is not None,
            "clip": registry.clip_model is not None,
            "sentenceTransformer": registry.sentence_model is not None,
        },
        "configured": {
            "yoloModel": settings.yolo_model,
            "clipModel": settings.clip_model,
            "sentenceModel": settings.sentence_model,
        },
        "loadWarnings": registry.load_errors,
    }


@app.post("/api/ai/validate-image")
async def validate_image(
    image: UploadFile = File(...),
    title: str = Form(""),
    description: str = Form(""),
    category: str = Form(""),
    color: str = Form(""),
    brand: str = Form(""),
    distinctiveFeatures: str = Form(""),
    location: str = Form(""),
) -> Dict[str, Any]:
    raw_bytes = await image.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Empty image uploaded.")

    quality = analyze_image_quality(raw_bytes)
    if not quality["valid"]:
        return {
            "accepted": False,
            "mode": registry.mode,
            "qualityScore": quality["qualityScore"],
            "consistencyScore": 0.0,
            "blurScore": quality["blurScore"],
            "brightnessScore": quality["brightnessScore"],
            "width": quality["width"],
            "height": quality["height"],
            "format": quality["format"],
            "detectedObjects": [],
            "aiTags": [],
            "clipEmbedding": [],
            "textEmbedding": [],
            "reasons": quality["reasons"],
            "warnings": quality["warnings"],
        }

    pil_img = quality["pil_image"]
    cv_img = quality["cv_image"]

    detections = registry.detect_objects(pil_img, cv_img)
    consistency = registry.compute_clip_consistency(
        pil_img, cv_img, f"{title} {description}".strip(), category, color, brand
    )
    clip_embedding = registry.encode_image_clip(pil_img, cv_img)
    combined_text = " | ".join(
        p for p in [title, description, category, color, brand, distinctiveFeatures, location] if p
    )
    text_embedding = registry.encode_text(combined_text)

    reasons: List[str] = []
    warnings: List[str] = list(quality["warnings"])

    if consistency["isLikelySpamOrScreenshot"]:
        reasons.append(
            "AI detected that the image resembles a screenshot, blank frame, or non-item graphic rather than a real photograph."
        )

    # Check YOLO rejections if real YOLO loaded
    if registry.yolo_model is not None:
        if detections:
            top_labels = [d["label"] for d in detections[:3]]
            if all(lbl in NON_ITEM_YOLO_CLASSES for lbl in top_labels):
                reasons.append(
                    f"Detected scene/fixture ({', '.join(top_labels)}) does not match a recoverable lost-and-found item."
                )
        elif consistency["consistencyScore"] < 0.30:
            reasons.append(
                "No recognizable lost-and-found object detected and image does not match the description."
            )
    else:
        if not detections:
            warnings.append("Running in lightweight mode; foreground object bounds were faint.")

    if consistency["consistencyScore"] < 0.18:
        reasons.append(
            "Uploaded photograph has very low consistency with the submitted item description and category."
        )
    elif consistency["consistencyScore"] < 0.32:
        warnings.append(
            "Description-to-image alignment is moderate; double-check that category and color match the photo."
        )

    accepted = len(reasons) == 0
    ai_tags = list(dict.fromkeys(
        [d["label"] for d in detections[:5]]
        + ([category.lower()] if category else [])
        + ([color.lower()] if color else [])
    ))

    return {
        "accepted": accepted,
        "mode": registry.mode,
        "qualityScore": quality["qualityScore"],
        "consistencyScore": consistency["consistencyScore"],
        "blurScore": quality["blurScore"],
        "brightnessScore": quality["brightnessScore"],
        "width": quality["width"],
        "height": quality["height"],
        "format": quality["format"],
        "detectedObjects": detections,
        "aiTags": ai_tags,
        "clipEmbedding": clip_embedding,
        "textEmbedding": text_embedding,
        "reasons": reasons,
        "warnings": warnings,
    }


@app.post("/api/ai/embed-text")
def embed_text(payload: EmbedTextRequest) -> Dict[str, Any]:
    combined_text = " | ".join(
        p for p in [
            payload.title,
            payload.description,
            payload.category,
            payload.color,
            payload.brand,
            payload.distinctiveFeatures,
            payload.location,
        ]
        if p
    )
    vector = registry.encode_text(combined_text)
    return {
        "mode": registry.mode,
        "dimension": len(vector),
        "textEmbedding": vector,
    }


@app.post("/api/ai/match")
def match_items(payload: MatchRequest) -> Dict[str, Any]:
    matches = rank_candidates(
        query=payload.query.model_dump(),
        candidates=[c.model_dump() for c in payload.candidates],
        min_score=payload.minScore,
        top_k=payload.topK,
    )
    return {
        "mode": registry.mode,
        "totalEvaluated": len(payload.candidates),
        "matchCount": len(matches),
        "matches": matches,
    }
