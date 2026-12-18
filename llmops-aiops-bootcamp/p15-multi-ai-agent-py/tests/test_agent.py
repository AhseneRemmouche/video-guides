"""The LangGraph agent with a fake chat model and a fake search tool."""
from langchain_core.messages import AIMessage

import app.core.ai_agent as ai_agent
from tests.conftest import fake_search


def test_answer_without_search(monkeypatch, fake_model):
    model = fake_model(AIMessage(content="Hello from the fake model."))
    monkeypatch.setattr(ai_agent, "get_llm", lambda llm_id: model)
    answer = ai_agent.get_response_from_ai_agents(
        "openai/gpt-oss-120b", ["What is new in AI?"], False, "You are a helpful assistant.")
    assert answer == "Hello from the fake model."
    first_call = model.seen[0]
    assert [m.type for m in first_call] == ["system", "human"]
    assert first_call[0].content == "You are a helpful assistant."


def test_answer_with_search_calls_the_tool(monkeypatch, fake_model):
    model = fake_model(
        AIMessage(content="", tool_calls=[{"name": "tavily_search", "args": {"query": "AI news"}, "id": "call_1"}]),
        AIMessage(content="Summary of the search results."),
    )
    monkeypatch.setattr(ai_agent, "get_llm", lambda llm_id: model)
    monkeypatch.setattr(ai_agent, "TavilySearch", lambda max_results: fake_search)
    answer = ai_agent.get_response_from_ai_agents(
        "openai/gpt-oss-120b", ["Latest AI news?"], True, "You are a news agent.")
    assert answer == "Summary of the search results."
    assert len(model.seen) == 2                      # model -> tool -> model
    tool_msg = model.seen[1][-1]
    assert tool_msg.type == "tool" and "AI news" in tool_msg.content


def test_model_routing():
    assert type(ai_agent.get_llm("openai/gpt-oss-20b")).__name__ == "ChatGroq"
    claude = ai_agent.get_llm("claude-haiku-5-5")
    assert type(claude).__name__ == "ChatAnthropic" and claude.max_tokens >= 1000


def test_claude_style_content_blocks(monkeypatch, fake_model):
    """Claude can answer with a list of content blocks; .text joins the text parts."""
    model = fake_model(AIMessage(content=[{"type": "text", "text": "Block answer."}]))
    monkeypatch.setattr(ai_agent, "get_llm", lambda llm_id: model)
    assert ai_agent.get_response_from_ai_agents("claude-haiku-5-5", ["Hi"], False, "Be brief.") == "Block answer."
