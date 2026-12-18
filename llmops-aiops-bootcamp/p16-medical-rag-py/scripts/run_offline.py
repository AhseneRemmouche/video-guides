"""Run the course's Flask app on your computer without any API key (not in the video).

  uv run python scripts/run_offline.py                  # stand-in LLM: echoes the retrieved notes
  uv run --env-file .env python scripts/run_offline.py --llm claude   # a real model from .env
  uv run --env-file .env python scripts/run_offline.py --llm groq

Builds the FAISS index from data/ first if vectorstore/db_faiss does not exist yet.
"""
import argparse
import os
import sys
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)                                  # the course code uses relative paths

parser = argparse.ArgumentParser()
parser.add_argument("--llm", choices=["offline", "groq", "claude", "huggingface"], default="offline")
parser.add_argument("--port", type=int, default=5000)
args = parser.parse_args()

from app.config.config import DB_FAISS_PATH
from app.components.data_loader import process_and_store_pdfs
import app.components.retriever as retriever

if not os.path.exists(DB_FAISS_PATH):
    print("No vector store yet: building it from data/ ...")
    process_and_store_pdfs()

if args.llm == "offline":
    from tests.fakes import ContextEchoLLM
    mock.patch.object(retriever, "load_llm", lambda *a, **k: ContextEchoLLM()).start()
else:
    from app.components.llm import load_llm
    mock.patch.object(retriever, "load_llm", lambda *a, **k: load_llm(args.llm)).start()

from app.application import app

print(f"LLM: {args.llm}. Open http://127.0.0.1:{args.port}")
app.run(host="127.0.0.1", port=args.port, debug=False, use_reloader=False)
