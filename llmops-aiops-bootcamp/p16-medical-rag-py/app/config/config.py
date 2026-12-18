import os
from dotenv import load_dotenv

load_dotenv()   # added: read .env before the values below are read
HF_TOKEN = os.environ.get("HF_TOKEN")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY")

HUGGINGFACE_REPO_ID="mistralai/Mistral-7B-Instruct-v0.3"
DB_FAISS_PATH="vectorstore/db_faiss"
DATA_PATH="data/"
CHUNK_SIZE=500
CHUNK_OVERLAP=50

# Added in this build (not in the video)
LLM_PROVIDER = os.environ.get("LLM_PROVIDER", "groq")   # groq | claude | huggingface
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.1-8b-instant")
CLAUDE_MODEL = os.environ.get("CLAUDE_MODEL", "claude-haiku-5-5")
RETRIEVER_K = int(os.environ.get("RETRIEVER_K", "1"))
