from langchain_core.prompts import ChatPromptTemplate
from src.config.config import GROQ_API_KEY, GROQ_MODEL, LLM_PROVIDER


def make_llm():
    """Groq as in the course, or Claude when LLM_PROVIDER=claude. Everything else stays the same."""
    if LLM_PROVIDER == "claude":
        from langchain_anthropic import ChatAnthropic
        return ChatAnthropic(model="claude-haiku-5-5", max_tokens=4000)
    from langchain_groq import ChatGroq
    return ChatGroq(api_key=GROQ_API_KEY, model=GROQ_MODEL, temperature=0.3)


llm = make_llm()


itnineary_prompt = ChatPromptTemplate([
    ("system" , "You are a helpful travel asssistant. Create a day trip itineary for {city} based on user's interest : {interests}. Provide a brief , bulleted itineary"),
    ("human" , "Create a itineary for my day trip")
])

def generate_itineary(city:str , interests:list[str]) -> str:
    response = llm.invoke(
        itnineary_prompt.format_messages(city=city,interests=', '.join(interests))
    )

    content = response.content
    if isinstance(content, list):  # a list of blocks (Claude can answer this way): keep the text parts
        content = "".join(b.get("text", "") for b in content if isinstance(b, dict) and b.get("type") == "text")
    return content
