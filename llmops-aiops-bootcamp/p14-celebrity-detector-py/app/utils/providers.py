"""Guide addition: pick the model provider with LLM_PROVIDER (groq, claude or gemini).

groq (default) uses the course's two classes; claude and gemini use the _claude twins.
create_app() loads .env before routes.py imports this module, so a value in .env works.
"""
import os

PROVIDER = os.getenv("LLM_PROVIDER", "groq").strip().lower()

if PROVIDER in ("claude", "gemini"):
    from app.utils.celebrity_detector_claude import CelebrityDetector
    from app.utils.qa_engine_claude import QAEngine
else:
    from app.utils.celebrity_detector import CelebrityDetector
    from app.utils.qa_engine import QAEngine

__all__ = ["CelebrityDetector", "QAEngine", "PROVIDER"]
