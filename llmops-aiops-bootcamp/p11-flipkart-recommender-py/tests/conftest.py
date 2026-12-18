import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)  # the course code opens "data/flipkart_product_review.csv" relative to the project folder

# Use the locally cached embedding model; never try to reach the Hub during tests.
os.environ.setdefault("HF_HUB_OFFLINE", "1")

# Dummy values only: nothing in the tests talks to Groq, Hugging Face or Astra DB.
for name, value in {
    "GROQ_API_KEY": "test-not-a-real-key",
    "HF_TOKEN": "test-not-a-real-token",
    "HUGGINGFACEHUB_API_TOKEN": "test-not-a-real-token",
    "ASTRA_DB_API_ENDPOINT": "https://example-db-id-us-east-2.apps.astra.datastax.com",
    "ASTRA_DB_APPLICATION_TOKEN": "test-not-a-real-token",
    "ASTRA_DB_KEYSPACE": "default_keyspace",
}.items():
    os.environ.setdefault(name, value)

from tests.fakes import RecordingChatModel, fake_astra_factory, local_embeddings  # noqa: E402


@pytest.fixture(scope="session")
def embeddings():
    return local_embeddings()


@pytest.fixture
def offline(monkeypatch, embeddings):
    """Patch the three online services. Returns a dict with the fake model and the store."""
    import flipkart.data_ingestion as di
    import flipkart.rag_chain as rc

    holder: dict = {}
    monkeypatch.setattr(di, "HuggingFaceEndpointEmbeddings", lambda model: embeddings)
    monkeypatch.setattr(di, "AstraDBVectorStore", fake_astra_factory(holder))

    model = RecordingChatModel(responses=["answer 1", "rephrased question", "answer 2", "answer 3"])
    model.seen = []
    monkeypatch.setattr(rc, "ChatGroq", lambda model_name=None, **kw: model)
    holder["model"] = model
    return holder
