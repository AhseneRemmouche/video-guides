"""Stand-ins for the three online services, so the tests need no account and no key.

- Groq chat model   -> RecordingChatModel (answers from a list, remembers every prompt)
- Astra DB          -> InMemoryVectorStore from langchain-core
- HF Inference API  -> sentence-transformers on this machine (all-MiniLM-L6-v2), or a tiny
                       hash embedding when sentence-transformers is not installed
"""
import hashlib
import math

from langchain_core.embeddings import Embeddings
from langchain_core.language_models.fake_chat_models import FakeListChatModel
from langchain_core.vectorstores import InMemoryVectorStore


class RecordingChatModel(FakeListChatModel):
    """FakeListChatModel that also keeps the messages of every call in .seen."""

    seen: list = []

    def _call(self, messages, stop=None, run_manager=None, **kwargs):
        self.seen.append([(m.type, m.content) for m in messages])
        return super()._call(messages, stop=stop, run_manager=run_manager, **kwargs)


class HashEmbeddings(Embeddings):
    """Deterministic bag-of-words vectors: enough to test the plumbing without a model."""

    def __init__(self, size: int = 256):
        self.size = size

    def _vec(self, text: str):
        v = [0.0] * self.size
        for word in text.lower().split():
            h = int(hashlib.md5(word.encode()).hexdigest(), 16)
            v[h % self.size] += 1.0
        n = math.sqrt(sum(x * x for x in v)) or 1.0
        return [x / n for x in v]

    def embed_documents(self, texts):
        return [self._vec(t) for t in texts]

    def embed_query(self, text):
        return self._vec(text)


def local_embeddings():
    """Real embeddings computed on this machine (needs: uv sync --group local)."""
    try:
        from langchain_huggingface import HuggingFaceEmbeddings
        import sentence_transformers  # noqa: F401
    except ImportError:
        return HashEmbeddings()
    return HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")


def fake_astra_factory(store_holder: dict):
    """Returns a replacement for AstraDBVectorStore(...) that builds an in-memory store."""

    def factory(*, embedding, collection_name, api_endpoint, token, namespace, **kwargs):
        store = InMemoryVectorStore(embedding=embedding)
        store_holder.update(store=store, collection_name=collection_name,
                            api_endpoint=api_endpoint, token=token, namespace=namespace)
        return store

    return factory
