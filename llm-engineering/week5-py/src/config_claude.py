"""Shared configuration for the Claude version of the Week 5 RAG project.

Chat: Claude (claude-haiku-5-5) through langchain-anthropic - needs ANTHROPIC_API_KEY.
Embeddings: a small open-source model run locally and free through langchain-huggingface
(Claude has no embeddings API). No Ollama and no OpenAI key needed.

Unlike config.py there is no SSL shim here: this version talks to the Anthropic API over
real HTTPS, so Python's normal certificate checks must stay in place.
"""
import os
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(override=True)

# --- Models ---
CHAT_MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")
EMBED_MODEL = os.getenv("HF_EMBED_MODEL", "sentence-transformers/all-MiniLM-L6-v2")  # 384 dimensions

# --- Paths ---
PROJECT_ROOT = Path(__file__).resolve().parent.parent
KNOWLEDGE_DIR = PROJECT_ROOT / "knowledge"
# A separate store: these vectors (384 numbers) cannot mix with the Ollama ones (768).
CHROMA_DIR = PROJECT_ROOT / "chroma_db_claude"
COLLECTION_NAME = "insurellm"

# --- Chunking ---
CHUNK_SIZE = 500
CHUNK_OVERLAP = 100
