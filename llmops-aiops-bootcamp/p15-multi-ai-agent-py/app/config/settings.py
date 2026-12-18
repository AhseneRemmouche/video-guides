from dotenv import load_dotenv
import os

load_dotenv()

class Settings:
    GROQ_API_KEY = os.getenv("GROQ_API_KEY")
    TAVILY_API_KEY = os.getenv("TAVILY_API_KEY")
    ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")   # only needed for the Claude model

    # The video's two models (llama3-70b-8192, llama-3.3-70b-versatile) are retired on Groq's free tier.
    # Groq models first, then Claude: any name that starts with "claude" is sent to Anthropic.
    ALLOWED_MODEL_NAMES = [
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "claude-haiku-5-5",
    ]

    # Where the Streamlit page sends its requests (same container: localhost)
    BACKEND_URL = os.getenv("BACKEND_URL", "http://127.0.0.1:9999/chat")

settings=Settings()
