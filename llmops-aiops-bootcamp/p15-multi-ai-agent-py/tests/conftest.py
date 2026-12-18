"""Shared test helpers: fake keys, a fake tool-calling chat model and a fake web search tool.
Nothing here talks to Groq, Anthropic or Tavily."""
import os

os.environ.setdefault("GROQ_API_KEY", "fake-key-for-tests")
os.environ.setdefault("TAVILY_API_KEY", "fake-key-for-tests")
os.environ.setdefault("ANTHROPIC_API_KEY", "fake-key-for-tests")

import pytest
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult
from langchain_core.tools import tool


class FakeToolCallingModel(BaseChatModel):
    """Returns prepared AIMessages one per call and records what it was sent."""

    replies: list
    seen: list = []

    @property
    def _llm_type(self):
        return "fake-tool-calling"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        self.seen.append(list(messages))
        reply = self.replies[min(len(self.seen) - 1, len(self.replies) - 1)]
        return ChatResult(generations=[ChatGeneration(message=reply)])


@tool("tavily_search")
def fake_search(query: str) -> str:
    """Pretend web search: returns one canned result."""
    return '{"results": [{"url": "https://example.com/a", "content": "Result for ' + query + '"}]}'


@pytest.fixture
def fake_model():
    def make(*replies):
        return FakeToolCallingModel(replies=list(replies), seen=[])
    return make
