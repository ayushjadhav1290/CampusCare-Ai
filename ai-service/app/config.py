"""
Configuration and model lifecycle management for Campus Care AI Microservice.
"""
import os
from functools import lru_cache
from pydantic import BaseModel


class Settings(BaseModel):
    host: str = os.getenv("HOST", "0.0.0.0")
    port: int = int(os.getenv("PORT", "8000"))
    lightweight_mode: str = os.getenv("AI_LIGHTWEIGHT_MODE", "auto").lower()
    yolo_model: str = os.getenv("YOLO_MODEL", "yolov8n.pt")
    clip_model: str = os.getenv("CLIP_MODEL", "openai/clip-vit-base-patch32")
    sentence_model: str = os.getenv("SENTENCE_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
    min_image_width: int = 160
    min_image_height: int = 160
    min_blur_variance: float = 35.0
    min_brightness: float = 28.0
    max_brightness: float = 245.0
    allowed_origins: str = os.getenv("ALLOWED_ORIGINS", "*")


@lru_cache()
def get_settings() -> Settings:
    return Settings()
