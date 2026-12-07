"""
AI Model Registry: PyTorch, YOLO (Ultralytics), CLIP (Transformers), and Sentence-Transformers.
Provides real deep-learning inference when models are available and a deterministic
OpenCV + Scikit-learn fallback if AI_LIGHTWEIGHT_MODE=true or offline in auto mode.
"""
import hashlib
import logging
from typing import Dict, Any, List, Optional
import cv2
import numpy as np
from PIL import Image

from app.config import get_settings

logger = logging.getLogger("campuscare.ai.models")

# COCO labels commonly associated with campus lost-and-found items
CAMPUS_RELEVANT_YOLO_CLASSES = {
    "backpack", "umbrella", "handbag", "tie", "suitcase", "sports ball",
    "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl",
    "laptop", "mouse", "remote", "keyboard", "cell phone", "book",
    "clock", "scissors", "teddy bear", "hair drier", "toothbrush",
    "bicycle", "motorcycle", "eyeglasses", "sunglasses",
}

NON_ITEM_YOLO_CLASSES = {
    "traffic light", "fire hydrant", "stop sign", "parking meter",
    "toilet", "bed", "dining table", "sink", "refrigerator",
}


class ModelRegistry:
    def __init__(self) -> None:
        self.settings = get_settings()
        self.device = "cpu"
        self.mode = "initializing"
        self.yolo_model = None
        self.clip_model = None
        self.clip_processor = None
        self.sentence_model = None
        self.torch = None
        self.load_errors: Dict[str, str] = {}

    def initialize(self) -> None:
        if self.settings.lightweight_mode == "true":
            self.mode = "lightweight"
            logger.info("AI_LIGHTWEIGHT_MODE=true; using OpenCV + Scikit-learn lightweight mode.")
            return

        try:
            import torch
            self.torch = torch
            self.device = "cuda" if torch.cuda.is_available() else "cpu"
        except Exception as exc:
            self.load_errors["torch"] = str(exc)
            if self.settings.lightweight_mode == "false":
                raise
            self.mode = "lightweight"
            logger.warning("PyTorch unavailable (%s); falling back to lightweight mode.", exc)
            return

        # Load YOLOv8
        try:
            from ultralytics import YOLO
            self.yolo_model = YOLO(self.settings.yolo_model)
            logger.info("Loaded YOLO model: %s", self.settings.yolo_model)
        except Exception as exc:
            self.load_errors["yolo"] = str(exc)
            logger.warning("Could not load YOLO (%s).", exc)
            if self.settings.lightweight_mode == "false":
                raise

        # Load CLIP
        try:
            from transformers import CLIPProcessor, CLIPModel
            self.clip_processor = CLIPProcessor.from_pretrained(self.settings.clip_model)
            self.clip_model = CLIPModel.from_pretrained(self.settings.clip_model).to(self.device)
            self.clip_model.eval()
            logger.info("Loaded CLIP model: %s on %s", self.settings.clip_model, self.device)
        except Exception as exc:
            self.load_errors["clip"] = str(exc)
            logger.warning("Could not load CLIP (%s).", exc)
            if self.settings.lightweight_mode == "false":
                raise

        # Load SentenceTransformer
        try:
            from sentence_transformers import SentenceTransformer
            self.sentence_model = SentenceTransformer(self.settings.sentence_model, device=self.device)
            logger.info("Loaded SentenceTransformer: %s", self.settings.sentence_model)
        except Exception as exc:
            self.load_errors["sentence_transformer"] = str(exc)
            logger.warning("Could not load SentenceTransformer (%s).", exc)
            if self.settings.lightweight_mode == "false":
                raise

        loaded_count = sum(
            1 for m in (self.yolo_model, self.clip_model, self.sentence_model) if m is not None
        )
        if loaded_count == 3:
            self.mode = "full"
        elif loaded_count > 0:
            self.mode = "hybrid"
        else:
            self.mode = "lightweight"

    def detect_objects(self, pil_image: Image.Image, cv_image: np.ndarray) -> List[Dict[str, Any]]:
        """Run YOLOv8 object detection, or OpenCV contour/saliency fallback if unavailable."""
        if self.yolo_model is not None:
            results = self.yolo_model.predict(pil_image, conf=0.20, verbose=False)
            detections: List[Dict[str, Any]] = []
            for result in results:
                names = result.names
                for box in result.boxes:
                    cls_id = int(box.cls[0])
                    label = str(names.get(cls_id, cls_id)).lower()
                    conf = float(box.conf[0])
                    xyxy = [round(float(v), 1) for v in box.xyxy[0].tolist()]
                    detections.append({
                        "label": label,
                        "confidence": round(conf, 4),
                        "bbox": xyxy,
                        "campusRelevant": label in CAMPUS_RELEVANT_YOLO_CLASSES,
                    })
            detections.sort(key=lambda d: d["confidence"], reverse=True)
            return detections

        # Lightweight OpenCV foreground contour detector fallback
        gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)
        blurred = cv2.GaussianBlur(gray, (5, 5), 0)
        edges = cv2.Canny(blurred, 40, 140)
        contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        img_area = float(gray.shape[0] * gray.shape[1])
        significant = [c for c in contours if cv2.contourArea(c) > img_area * 0.015]
        if not significant:
            return []
        largest = max(significant, key=cv2.contourArea)
        x, y, w, h = cv2.boundingRect(largest)
        area_ratio = min(0.95, float(cv2.contourArea(largest)) / img_area + 0.35)
        return [{
            "label": "detected_object",
            "confidence": round(area_ratio, 4),
            "bbox": [float(x), float(y), float(x + w), float(y + h)],
            "campusRelevant": True,
        }]

    def encode_image_clip(self, pil_image: Image.Image, cv_image: np.ndarray) -> List[float]:
        """Compute L2-normalized 512-d CLIP image embedding (or color+HOG lightweight vector)."""
        if self.clip_model is not None and self.clip_processor is not None and self.torch is not None:
            inputs = self.clip_processor(images=pil_image, return_tensors="pt").to(self.device)
            with self.torch.no_grad():
                features = self.clip_model.get_image_features(**inputs)
                if hasattr(features, "pooler_output"):
                    features = features.pooler_output
                elif isinstance(features, (tuple, list)):
                    features = features[0]
                features = features / features.norm(p=2, dim=-1, keepdim=True)
            return [round(float(v), 6) for v in features[0].cpu().numpy().tolist()]

        return self._lightweight_image_embedding(cv_image)

    def compute_clip_consistency(
        self,
        pil_image: Image.Image,
        cv_image: np.ndarray,
        description: str,
        category: str,
        color: str = "",
        brand: str = "",
    ) -> Dict[str, Any]:
        """
        Evaluate whether the image matches the user's description/category and depicts
        a tangible lost-and-found item rather than blank/spam/screenshot content.
        """
        prompt_parts = [p.strip() for p in [color, brand, category] if p and p.strip()]
        item_label = " ".join(prompt_parts) if prompt_parts else "personal belonging"
        target_prompt = f"a photo of a {item_label}: {description}".strip()
        generic_item_prompt = f"a clear photograph of a lost or found {category or 'personal item'}"
        spam_prompts = [
            "a computer screenshot of text or website",
            "a blank wall or empty floor with no object",
            "an internet meme or graphic illustration",
        ]

        if self.clip_model is not None and self.clip_processor is not None and self.torch is not None:
            texts = [target_prompt, generic_item_prompt] + spam_prompts
            inputs = self.clip_processor(
                text=texts, images=pil_image, return_tensors="pt", padding=True, truncation=True
            ).to(self.device)
            with self.torch.no_grad():
                outputs = self.clip_model(**inputs)
                logits = outputs.logits_per_image[0]
                probs = self.torch.softmax(logits, dim=0).cpu().numpy()

            # Raw cosine similarities for fine-grained consistency score
            img_emb = outputs.image_embeds / outputs.image_embeds.norm(p=2, dim=-1, keepdim=True)
            txt_emb = outputs.text_embeds / outputs.text_embeds.norm(p=2, dim=-1, keepdim=True)
            cos_sims = (img_emb @ txt_emb.T)[0].cpu().numpy()

            target_sim = float(cos_sims[0])
            generic_sim = float(cos_sims[1])
            spam_prob = float(np.sum(probs[2:]))

            # CLIP image-text cosine similarity usually falls in [0.16, 0.36]
            normalized_consistency = float(np.clip((max(target_sim, generic_sim) - 0.15) / 0.18, 0.0, 1.0))
            return {
                "consistencyScore": round(normalized_consistency, 4),
                "rawTargetSimilarity": round(target_sim, 4),
                "spamProbability": round(spam_prob, 4),
                "isLikelySpamOrScreenshot": spam_prob > 0.62,
            }

        # Lightweight heuristic consistency check using HSV dominant color + edge presence
        hsv = cv2.cvtColor(cv_image, cv2.COLOR_BGR2HSV)
        mean_sat = float(np.mean(hsv[:, :, 1]))
        gray = cv2.cvtColor(cv_image, cv2.COLOR_BGR2GRAY)
        edge_ratio = float(np.count_nonzero(cv2.Canny(gray, 50, 150))) / float(gray.size)
        color_match_bonus = self._check_lightweight_color_hint(hsv, color)
        score = float(np.clip(0.45 + min(0.30, edge_ratio * 3.0) + color_match_bonus + (0.08 if mean_sat > 20 else 0.0), 0.0, 1.0))
        return {
            "consistencyScore": round(score, 4),
            "rawTargetSimilarity": round(score, 4),
            "spamProbability": 0.05 if edge_ratio > 0.006 else 0.45,
            "isLikelySpamOrScreenshot": edge_ratio < 0.002,
        }

    def encode_text(self, text: str) -> List[float]:
        """Compute L2-normalized 384-d semantic embedding via Sentence-Transformers."""
        clean_text = (text or "").strip()
        if not clean_text:
            return [0.0] * 384

        if self.sentence_model is not None:
            vec = self.sentence_model.encode(clean_text, normalize_embeddings=True)
            return [round(float(v), 6) for v in vec.tolist()]

        return self._lightweight_text_embedding(clean_text, dim=384)

    @staticmethod
    def _lightweight_image_embedding(cv_image: np.ndarray, dim: int = 512) -> List[float]:
        """Deterministic 512-d HSV spatial color + gradient histogram vector normalized to unit L2."""
        resized = cv2.resize(cv_image, (128, 128))
        hsv = cv2.cvtColor(resized, cv2.COLOR_BGR2HSV)
        hist_h = cv2.calcHist([hsv], [0], None, [64], [0, 180]).flatten()
        hist_s = cv2.calcHist([hsv], [1], None, [64], [0, 256]).flatten()
        hist_v = cv2.calcHist([hsv], [2], None, [64], [0, 256]).flatten()
        gray = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
        gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
        mag, _ = cv2.cartToPolar(gx, gy)
        grad_hist = np.histogram(mag, bins=64, range=(0, 255))[0].astype(np.float32)

        # Pad / tile cleanly into 512 dims
        raw = np.concatenate([hist_h, hist_s, hist_v, grad_hist, hist_h, hist_s, hist_v, grad_hist]).astype(np.float32)
        raw = raw[:dim]
        norm = float(np.linalg.norm(raw))
        if norm > 0:
            raw = raw / norm
        return [round(float(v), 6) for v in raw.tolist()]

    @staticmethod
    def _lightweight_text_embedding(text: str, dim: int = 384) -> List[float]:
        """Deterministic hashed word + character n-gram projection normalized to unit L2."""
        vec = np.zeros(dim, dtype=np.float32)
        lowered = text.lower()
        tokens = [t.strip(".,!?:;()[]{}\"'") for t in lowered.split() if len(t.strip(".,!?:;()[]{}\"'")) >= 2]
        features = list(tokens)
        for token in tokens:
            for i in range(max(0, len(token) - 2)):
                features.append(token[i:i + 3])
        for feat in features:
            digest = hashlib.sha256(feat.encode("utf-8")).digest()
            idx = int.from_bytes(digest[:4], "little") % dim
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign
        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec = vec / norm
        return [round(float(v), 6) for v in vec.tolist()]

    @staticmethod
    def _check_lightweight_color_hint(hsv: np.ndarray, color: str) -> float:
        if not color:
            return 0.05
        c = color.lower()
        mean_v = float(np.mean(hsv[:, :, 2]))
        mean_s = float(np.mean(hsv[:, :, 1]))
        if "black" in c and mean_v < 110:
            return 0.15
        if ("white" in c or "silver" in c) and mean_v > 140 and mean_s < 70:
            return 0.15
        return 0.08


registry = ModelRegistry()
