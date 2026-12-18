import os
import shutil
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.environ["HF_HUB_OFFLINE"] = "1"            # use the cached MiniLM model, never call the Hub
os.environ.setdefault("GROQ_API_KEY", "test-not-a-real-key")
os.environ.setdefault("ANTHROPIC_API_KEY", "test-not-a-real-key")
os.environ.setdefault("FLASK_SECRET_KEY", "test-secret")


@pytest.fixture
def workdir(tmp_path, monkeypatch):
    """An empty project folder with only data/sample_medical_notes.pdf in it.
    The course code uses the relative paths data/ and vectorstore/db_faiss."""
    (tmp_path / "data").mkdir()
    shutil.copy(ROOT / "data" / "sample_medical_notes.pdf", tmp_path / "data")
    monkeypatch.chdir(tmp_path)
    return tmp_path


@pytest.fixture
def built_store(workdir):
    """workdir plus a FAISS index made by the course's own data loader."""
    from app.components.data_loader import process_and_store_pdfs
    process_and_store_pdfs()
    return workdir
