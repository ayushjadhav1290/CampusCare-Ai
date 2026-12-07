"""
Unit and integration tests for Campus Care AI Microservice.
"""
import io
import os
import unittest
import numpy as np
from PIL import Image, ImageDraw

os.environ.setdefault("AI_LIGHTWEIGHT_MODE", "true")

from app.services.quality import analyze_image_quality
from app.services.vision_models import ModelRegistry
from app.services.matcher import rank_candidates


def make_clear_item_png() -> bytes:
    img = Image.new("RGB", (320, 240), color=(230, 234, 240))
    draw = ImageDraw.Draw(img)
    draw.rectangle([70, 50, 250, 190], fill=(25, 45, 90), outline=(10, 15, 30), width=4)
    draw.rectangle([100, 80, 220, 120], fill=(245, 190, 40))
    draw.line([(70, 50), (250, 190)], fill=(255, 255, 255), width=3)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def make_blank_png() -> bytes:
    img = Image.new("RGB", (320, 240), color=(255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class TestAIService(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.registry = ModelRegistry()
        cls.registry.initialize()

    def test_quality_accepts_clear_image(self):
        res = analyze_image_quality(make_clear_item_png())
        self.assertTrue(res["valid"])
        self.assertGreater(res["qualityScore"], 0.3)

    def test_quality_rejects_blank_image(self):
        res = analyze_image_quality(make_blank_png())
        self.assertFalse(res["valid"])
        self.assertTrue(len(res["reasons"]) > 0)

    def test_embeddings_and_matching(self):
        q_text = self.registry.encode_text("Navy Blue Dell Backpack Central Library")
        c1_text = self.registry.encode_text("Navy Blue Dell Laptop Backpack Library Reading Hall")
        c2_text = self.registry.encode_text("Red Steel Water Bottle Sports Complex")

        img_bytes = make_clear_item_png()
        qual = analyze_image_quality(img_bytes)
        clip_vec = self.registry.encode_image_clip(qual["pil_image"], qual["cv_image"])

        ranked = rank_candidates(
            query={
                "category": "Bags & Backpacks",
                "color": "Navy Blue",
                "brand": "Dell",
                "location": "Central Library",
                "clipEmbedding": clip_vec,
                "textEmbedding": q_text,
            },
            candidates=[
                {
                    "id": "cand-match",
                    "category": "Bags & Backpacks",
                    "color": "Navy Blue",
                    "brand": "Dell",
                    "location": "Central Library Reading Hall",
                    "clipEmbedding": clip_vec,
                    "textEmbedding": c1_text,
                },
                {
                    "id": "cand-mismatch",
                    "category": "Water Bottles & Containers",
                    "color": "Red",
                    "brand": "Milton",
                    "location": "Sports Complex",
                    "clipEmbedding": [0.0] * len(clip_vec),
                    "textEmbedding": c2_text,
                },
            ],
            min_score=0.40,
        )
        self.assertEqual(len(ranked), 1)
        self.assertEqual(ranked[0]["candidateId"], "cand-match")
        self.assertGreater(ranked[0]["scores"]["overallScore"], 0.70)


if __name__ == "__main__":
    unittest.main()
