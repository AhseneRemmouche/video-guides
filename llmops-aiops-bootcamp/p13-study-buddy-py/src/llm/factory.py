from src.config.settings import settings

def get_llm():
    # One switch for the whole app: LLM_PROVIDER=groq (default, as in the course) or LLM_PROVIDER=claude
    if settings.LLM_PROVIDER == "claude":
        from src.llm.claude_client import get_claude_llm
        return get_claude_llm()
    from src.llm.groq_client import get_groq_llm
    return get_groq_llm()
