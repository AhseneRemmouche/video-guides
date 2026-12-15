"""Scanner agent, Claude version: pick the best deals with STRUCTURED OUTPUT.

In the course, ScannerAgent sends scraped RSS deals to OpenAI with
`openai.chat.completions.parse(..., response_format=DealSelection)` and gets back a
validated Pydantic object. The Anthropic SDK has the same idea:
`claude.messages.parse(..., output_format=DealSelection)` sends the JSON schema of the
Pydantic model, the API constrains the reply to it, and the SDK validates it into
`response.parsed_output`. Here the "scraped" deals are the sample list in deals.py.
Needs ANTHROPIC_API_KEY in .env (one Haiku call).
"""

import os

import anthropic
from dotenv import load_dotenv
from pydantic import BaseModel

try:
    from deals import scan_for_deals
except ImportError:  # when run as a module
    from src.deals import scan_for_deals

load_dotenv(override=True)

MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")


class SelectedDeal(BaseModel):
    product_description: str
    price: float
    url: str


class DealSelection(BaseModel):
    deals: list[SelectedDeal]


SYSTEM_PROMPT = """You identify and summarize the 3 most detailed deals from a list, by selecting deals that have the most detailed, high quality description and the most clear price.
Summarize each product in 2-3 sentences; focus on the item itself, not the terms of the deal."""


def scan() -> DealSelection:
    claude = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
    deals = scan_for_deals()
    user_prompt = "Respond with the most promising 3 deals from this list.\n\nDeals:\n\n"
    user_prompt += "\n\n".join(
        f"{d.title}\n{d.description}\nPrice: ${d.actual_price:.2f}\nURL: {d.url}" for d in deals
    )
    response = claude.messages.parse(
        model=MODEL,
        max_tokens=2000,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": user_prompt}],
        output_format=DealSelection,  # a Pydantic class, like OpenAI's response_format
    )
    return response.parsed_output  # a DealSelection instance, already validated


if __name__ == "__main__":
    result = scan()
    print(f"Model: {MODEL}  -> {type(result).__name__} with {len(result.deals)} deals\n")
    for deal in result.deals:
        print(f"${deal.price:8.2f}  {deal.url}\n          {deal.product_description}\n")
