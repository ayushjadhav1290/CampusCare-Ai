"""
Scikit-learn + NumPy multimodal similarity ranking engine for Campus Care AI.
Combines CLIP visual cosine similarity, Sentence-Transformer semantic cosine similarity,
and structured metadata compatibility (category, color, brand, location, date).
"""
from datetime import datetime
from typing import Dict, Any, List, Optional
import numpy as np
from sklearn.metrics.pairwise import cosine_similarity


def _cosine_sim(vec_a: Optional[List[float]], vec_b: Optional[List[float]]) -> Optional[float]:
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return None
    a = np.asarray(vec_a, dtype=np.float32).reshape(1, -1)
    b = np.asarray(vec_b, dtype=np.float32).reshape(1, -1)
    if np.linalg.norm(a) == 0 or np.linalg.norm(b) == 0:
        return None
    sim = float(cosine_similarity(a, b)[0][0])
    # Map cosine [-1, 1] -> [0, 1]
    return float(np.clip((sim + 1.0) / 2.0 if sim < 0 else sim, 0.0, 1.0))


def _token_overlap(a: str, b: str) -> float:
    sa = {t.strip().lower() for t in (a or "").split() if len(t.strip()) > 1}
    sb = {t.strip().lower() for t in (b or "").split() if len(t.strip()) > 1}
    if not sa or not sb:
        return 0.0
    return float(len(sa & sb)) / float(len(sa | sb))


def _date_proximity(date_a: Optional[str], date_b: Optional[str]) -> float:
    if not date_a or not date_b:
        return 0.5
    try:
        da = datetime.fromisoformat(date_a.replace("Z", "+00:00"))
        db = datetime.fromisoformat(date_b.replace("Z", "+00:00"))
        diff_days = abs((da - db).days)
        if diff_days <= 1:
            return 1.0
        if diff_days <= 3:
            return 0.85
        if diff_days <= 7:
            return 0.70
        if diff_days <= 21:
            return 0.45
        return 0.25
    except Exception:
        return 0.5


def rank_candidates(
    query: Dict[str, Any],
    candidates: List[Dict[str, Any]],
    min_score: float = 0.42,
    top_k: int = 10,
) -> List[Dict[str, Any]]:
    """
    Compare query item against candidate items and return ranked matches with
    transparent score breakdown and human-readable AI explanations.
    """
    ranked: List[Dict[str, Any]] = []

    q_cat = (query.get("category") or "").strip().lower()
    q_color = (query.get("color") or "").strip().lower()
    q_brand = (query.get("brand") or "").strip().lower()
    q_loc = (query.get("location") or "").strip().lower()
    q_date = query.get("date")
    q_clip = query.get("clipEmbedding")
    q_text = query.get("textEmbedding")

    for cand in candidates:
        c_cat = (cand.get("category") or "").strip().lower()
        c_color = (cand.get("color") or "").strip().lower()
        c_brand = (cand.get("brand") or "").strip().lower()
        c_loc = (cand.get("location") or "").strip().lower()
        c_date = cand.get("date")

        # Category compatibility check
        category_match = bool(q_cat and c_cat and q_cat == c_cat)
        color_match = bool(q_color and c_color and (q_color in c_color or c_color in q_color))
        brand_match = bool(
            q_brand and c_brand and q_brand not in ("unknown", "none", "n/a")
            and (q_brand in c_brand or c_brand in q_brand)
        )
        loc_sim = _token_overlap(q_loc, c_loc)
        date_sim = _date_proximity(q_date, c_date)

        visual_score = _cosine_sim(q_clip, cand.get("clipEmbedding"))
        text_score = _cosine_sim(q_text, cand.get("textEmbedding")) or 0.0

        # Structured metadata score
        meta_score = (
            (0.40 if category_match else 0.05)
            + (0.25 if color_match else 0.05)
            + (0.20 if brand_match else (0.08 if not q_brand or not c_brand else 0.0))
            + 0.10 * loc_sim
            + 0.05 * date_sim
        )
        meta_score = float(np.clip(meta_score, 0.0, 1.0))

        # Adaptive fusion depending on whether both items have visual CLIP vectors
        if visual_score is not None:
            overall = 0.40 * visual_score + 0.35 * text_score + 0.25 * meta_score
        else:
            overall = 0.60 * text_score + 0.40 * meta_score

        # Penalty if categories explicitly conflict (e.g. Electronics vs Wallet)
        if q_cat and c_cat and q_cat != c_cat and q_cat != "other" and c_cat != "other":
            overall *= 0.65

        overall = round(float(np.clip(overall, 0.0, 1.0)), 4)
        if overall < min_score:
            continue

        explanations: List[str] = []
        if visual_score is not None and visual_score >= 0.68:
            explanations.append(f"Strong visual similarity ({round(visual_score * 100)}% CLIP image match)")
        elif visual_score is not None and visual_score >= 0.50:
            explanations.append(f"Moderate visual similarity ({round(visual_score * 100)}% CLIP image match)")
        if text_score >= 0.65:
            explanations.append(f"High semantic description match ({round(text_score * 100)}%)")
        elif text_score >= 0.45:
            explanations.append(f"Matching description keywords ({round(text_score * 100)}% semantic score)")
        if category_match:
            explanations.append(f"Same category ({cand.get('category')})")
        if color_match:
            explanations.append(f"Matching color ({cand.get('color')})")
        if brand_match:
            explanations.append(f"Matching brand ({cand.get('brand')})")
        if loc_sim >= 0.35:
            explanations.append("Nearby campus location")
        if not explanations:
            explanations.append("Combined attribute and contextual similarity")

        ranked.append({
            "candidateId": cand.get("id"),
            "scores": {
                "overallScore": overall,
                "visualScore": round(visual_score, 4) if visual_score is not None else None,
                "textScore": round(text_score, 4),
                "metadataScore": round(meta_score, 4),
                "categoryMatch": category_match,
                "colorMatch": color_match,
                "brandMatch": brand_match,
                "locationProximity": round(loc_sim, 4),
            },
            "explanation": explanations,
        })

    ranked.sort(key=lambda r: r["scores"]["overallScore"], reverse=True)
    return ranked[:top_k]
