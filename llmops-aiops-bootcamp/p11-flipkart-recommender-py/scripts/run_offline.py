"""Run the chatbot on your own machine without an Astra DB account (not in the video).

    uv sync --group local
    uv run python scripts/run_offline.py                     # no LLM key at all: a stand-in model
    uv run --env-file .env python scripts/run_offline.py --llm groq     # real Groq, local vector store
    uv run --group claude --env-file .env python scripts/run_offline.py --llm claude

The course code is used unchanged. Only three classes are swapped while it runs:
Astra DB -> an in-memory vector store, the Hugging Face endpoint -> the same kind of model
running on your CPU, and (with the default --llm offline) Groq -> a stand-in that just
shows which reviews were retrieved.
"""
import argparse
import os
import sys
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)

from langchain_core.language_models.chat_models import BaseChatModel  # noqa: E402
from langchain_core.messages import AIMessage  # noqa: E402
from langchain_core.outputs import ChatGeneration, ChatResult  # noqa: E402
from langchain_core.vectorstores import InMemoryVectorStore  # noqa: E402


class OfflineChatModel(BaseChatModel):
    """Answers without any LLM: echoes the start of the context it was given."""

    @property
    def _llm_type(self) -> str:
        return "offline"

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        system = messages[0].content
        if "CONTEXT:" in system:
            context = system.split("CONTEXT:", 1)[1].split("QUESTION:", 1)[0].strip()
            text = "Offline mode (no LLM). Reviews found: " + context[:400].replace("\n", " ") + " ..."
        else:  # the rephrasing call of the history-aware retriever
            text = messages[-1].content
        return ChatResult(generations=[ChatGeneration(message=AIMessage(content=text))])


def make_llm(kind: str):
    if kind == "offline":
        return lambda **kw: OfflineChatModel()
    if kind == "claude":
        from langchain_anthropic import ChatAnthropic
        return lambda **kw: ChatAnthropic(model="claude-haiku-5-5", max_tokens=4000)
    return None  # "groq": keep the course's ChatGroq (needs GROQ_API_KEY)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--llm", choices=["offline", "groq", "claude"], default="offline")
    parser.add_argument("--port", type=int, default=5000)
    args = parser.parse_args()

    from langchain_huggingface import HuggingFaceEmbeddings
    embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    store = InMemoryVectorStore(embedding=embeddings)

    patches = [
        mock.patch("flipkart.data_ingestion.HuggingFaceEndpointEmbeddings", lambda model: embeddings),
        mock.patch("flipkart.data_ingestion.AstraDBVectorStore", lambda **kw: store),
    ]
    llm = make_llm(args.llm)
    if llm is not None:
        patches.append(mock.patch("flipkart.rag_chain.ChatGroq", llm))

    for p in patches:
        p.start()
    from flipkart.data_ingestion import DataIngestor
    DataIngestor().ingest(load_existing=False)          # 450 reviews into the in-memory store
    print(f"Ingested {len(store.store)} reviews into the in-memory vector store")

    import app as app_module
    flask_app = app_module.create_app()
    flask_app.run(host="127.0.0.1", port=args.port, debug=False)


if __name__ == "__main__":
    main()
