from app.config.config import (
    LLM_PROVIDER, GROQ_API_KEY, GROQ_MODEL, CLAUDE_MODEL, HF_TOKEN, HUGGINGFACE_REPO_ID,
)

from app.common.logger import get_logger
from app.common.custom_exception import CustomException

logger = get_logger(__name__)

def load_llm(provider: str = LLM_PROVIDER):
    try:
        logger.info(f"Loading LLM (provider: {provider})")

        if provider == "groq":            # the presenter's repository today (July 2025)
            from langchain_groq import ChatGroq
            llm = ChatGroq(
                groq_api_key=GROQ_API_KEY,
                model_name=GROQ_MODEL,
                temperature=0.3,
                max_tokens=256,
            )
        elif provider == "claude":        # Claude instead of Groq / Hugging Face
            from langchain_anthropic import ChatAnthropic
            llm = ChatAnthropic(model=CLAUDE_MODEL, max_tokens=4000)
        elif provider == "huggingface":   # as in the video (lecture 266)
            from langchain_huggingface import HuggingFaceEndpoint
            llm = HuggingFaceEndpoint(
                repo_id=HUGGINGFACE_REPO_ID,
                huggingfacehub_api_token=HF_TOKEN,
                temperature=0.3,
                max_new_tokens=256,
                return_full_text=False,
            )
        else:
            raise ValueError(f"Unknown LLM_PROVIDER: {provider}")

        logger.info("LLM loaded successfully")
        return llm

    except Exception as e:
        error_message = CustomException("Failed to load an LLM", e)
        logger.error(str(error_message))
        return None
