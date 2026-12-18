import os
from dotenv import load_dotenv

load_dotenv()

class Settings():

    GROQ_API_KEY = os.getenv("GROQ_API_KEY")

    MODEL_NAME = "llama-3.1-8b-instant"

    TEMPERATURE = 0.9

    MAX_RETRIES = 3

    # Not in the video: pick the chat model with one line in .env (groq = the course, claude = Anthropic)
    LLM_PROVIDER = os.getenv("LLM_PROVIDER", "groq")

    ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")

    CLAUDE_MODEL = "claude-haiku-5-5"


settings = Settings()
