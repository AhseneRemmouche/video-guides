from langchain.agents import create_agent
from langchain_core.messages import AIMessage
from langchain_groq import ChatGroq
from langchain_anthropic import ChatAnthropic
from langchain_tavily import TavilySearch

from app.config.settings import settings


def get_llm(llm_id):
    """Pick the chat model: names starting with "claude" go to Anthropic, the rest to Groq."""
    if llm_id.startswith("claude"):
        return ChatAnthropic(model=llm_id, max_tokens=2048)
    return ChatGroq(model=llm_id)


def get_search_tools(allow_search):
    return [TavilySearch(max_results=2)] if allow_search else []


def get_response_from_ai_agents(llm_id , query , allow_search ,system_prompt):

    llm = get_llm(llm_id)

    tools = get_search_tools(allow_search)

    agent = create_agent(
        model=llm,
        tools=tools,
        system_prompt=system_prompt
    )

    state = {"messages" : query}

    response = agent.invoke(state)

    messages = response.get("messages")

    ai_messages = [message.text for message in messages if isinstance(message,AIMessage)]

    return ai_messages[-1]
