from langchain_anthropic import ChatAnthropic
from src.config.settings import settings

def get_claude_llm():
    # No temperature for Claude: the model's default sampling is used.
    # max_tokens leaves room for one JSON question (the course's prompts ask for a few lines).
    return ChatAnthropic(
        api_key = settings.ANTHROPIC_API_KEY,
        model = settings.CLAUDE_MODEL,
        max_tokens = 4000
    )
