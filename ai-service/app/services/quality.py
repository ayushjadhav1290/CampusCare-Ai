"""
OpenCV + Pillow image quality and integrity inspection for lost-and-found photos.
"""
from io import BytesIO
from typing import Dict, Any, List
import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError

from app.config import get_settings


def analyze_image_quality(image_bytes: bytes) -> Dict[str, Any]:
    """
    Validate image decodability, resolution, sharpness (Laplacian variance),
    brightness, contrast, and non-blank visual information using Pillow and OpenCV.
    """
    settings = get_settings()
    reasons: List[str] = []
    warnings: List[str] = []

    try:
        pil_img = Image.open(BytesIO(image_bytes))
        pil_format = (pil_img.format or "UNKNOWN").upper()
        pil_img = pil_img.convert("RGB")
    except (UnidentifiedImageError, Exception) as exc:
        return {
            "valid": False,
            "qualityScore": 0.0,
            "width": 0,
            "height": 0,
            "format": "UNKNOWN",
            "blurScore": 0.0,
            "brightnessScore": 0.0,
            "contrastScore": 0.0,
            "edgeDensity": 0.0,
            "reasons": [f"Uploaded file is not a valid readable image: {exc}"],
            "warnings": [],
            "pil_image": None,
            "cv_image": None,
        }

    width, height = pil_img.size
    rgb_np = np.array(pil_img)
    bgr_np = cv2.cvtColor(rgb_np, cv2.COLOR_RGB2BGR)
    gray = cv2.cvtColor(bgr_np, cv2.COLOR_BGR2GRAY)

    # Resolution check
    if width < settings.min_image_width or height < settings.min_image_height:
        reasons.append(
            f"Image resolution ({width}x{height}) is too low; minimum is "
            f"{settings.min_image_width}x{settings.min_image_height}px."
        )

    # Sharpness via Laplacian variance
    laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    if laplacian_var < settings.min_blur_variance:
        reasons.append(
            f"Image appears overly blurry (sharpness score {laplacian_var:.1f} < {settings.min_blur_variance})."
        )
    elif laplacian_var < 75.0:
        warnings.append("Image is slightly soft; a clearer photo helps improve AI matching.")

    # Brightness & contrast in grayscale / HSV
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))

    if brightness < settings.min_brightness:
        reasons.append("Image is too dark to clearly identify the item.")
    elif brightness > settings.max_brightness:
        reasons.append("Image is severely overexposed or blank white.")

    if contrast < 12.0:
        reasons.append("Image has insufficient visual detail (near-solid or blank frame).")

    # Edge density using Canny
    edges = cv2.Canny(gray, 60, 150)
    edge_density = float(np.count_nonzero(edges)) / float(edges.size)
    if edge_density < 0.004:
        warnings.append("Low object edge detail detected; ensure the item fills the frame.")

    # Compute normalized 0..1 quality score
    res_norm = min(1.0, min(width, height) / 480.0)
    sharp_norm = min(1.0, laplacian_var / 250.0)
    bright_norm = max(0.0, 1.0 - abs(brightness - 128.0) / 128.0)
    contrast_norm = min(1.0, contrast / 55.0)
    quality_score = round(
        0.25 * res_norm + 0.35 * sharp_norm + 0.20 * bright_norm + 0.20 * contrast_norm,
        4,
    )

    return {
        "valid": len(reasons) == 0,
        "qualityScore": quality_score,
        "width": width,
        "height": height,
        "format": pil_format,
        "blurScore": round(laplacian_var, 2),
        "brightnessScore": round(brightness, 2),
        "contrastScore": round(contrast, 2),
        "edgeDensity": round(edge_density, 4),
        "reasons": reasons,
        "warnings": warnings,
        "pil_image": pil_img,
        "cv_image": bgr_np,
    }
