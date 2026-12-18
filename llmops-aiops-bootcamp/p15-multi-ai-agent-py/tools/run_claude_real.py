"""One real call through the agent with Claude (no web search). Needs ANTHROPIC_API_KEY in the environment.
Run:  uv run --env-file .env python tools/run_claude_real.py"""
from app.core.ai_agent import get_response_from_ai_agents

answer = get_response_from_ai_agents(
    "claude-haiku-5-5",
    ["In two sentences: why does an AI agent need a web search tool?"],
    False,
    "You are a helpful teacher for beginners.",
)
print(answer)
