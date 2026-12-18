import os
from dotenv import load_dotenv

load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

# Guide additions (not in the video):
# Groq retired llama-3.3-70b-versatile for free/developer accounts on 2026-08-16; its suggested replacement is the default.
GROQ_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
# "groq" = as in the course; "claude" = Anthropic through LangChain (reads ANTHROPIC_API_KEY itself).
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "groq").lower()
