import os
import pathlib

import pytest
from langchain_core.language_models.fake_chat_models import FakeListChatModel

ROOT = pathlib.Path(__file__).resolve().parent.parent
os.chdir(ROOT)  # the course code uses paths relative to the project root


class RecordingFakeLLM(FakeListChatModel):
    """Stands in for ChatGroq: no key, no network. Remembers the last prompt it was sent."""
    last_prompt: str = ""

    def _call(self, messages, stop=None, run_manager=None, **kwargs):
        RecordingFakeLLM.last_prompt = "\n".join(str(m.content) for m in messages)
        return super()._call(messages, stop=stop, run_manager=run_manager, **kwargs)


FAKE_ANSWER = "1. Fake Anime - a stand-in answer from the fake model."


@pytest.fixture
def fake_groq(monkeypatch):
    """Replace ChatGroq inside src.recommender with the fake model."""
    import src.recommender as rec
    monkeypatch.setattr(rec, "ChatGroq", lambda **kwargs: RecordingFakeLLM(responses=[FAKE_ANSWER]))
    return RecordingFakeLLM


@pytest.fixture(scope="session")
def built_store():
    """Run the course's build pipeline once: CSV -> processed CSV -> chroma_db/ (real local embeddings)."""
    from pipeline.build_pipeline import main
    main()
    return ROOT / "chroma_db"
