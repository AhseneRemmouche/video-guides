"""Pricer agent, Claude version: estimate a fair price for a product description.

Same job as pricer_agent.py, but the model is Claude Haiku through the Anthropic
SDK instead of a local Ollama model behind the OpenAI-compatible API. In the real
Week 8 system this is one member of the EnsembleAgent (the frontier RAG pricer);
here it is a single short call, so we can verify the agent logic without Modal.
Needs ANTHROPIC_API_KEY in .env.
"""

import os
import re

import anthropic
from dotenv import load_dotenv

load_dotenv(override=True)

MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")

claude = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY

SYSTEM = "You estimate the fair retail price of a product in US dollars. Reply with just a number, no words, no dollar sign."


def get_price(text: str) -> float:
    """Pull the first number out of a model reply."""
    text = text.replace("$", "").replace(",", "")
    match = re.search(r"[-+]?\d*\.\d+|\d+", text)
    return float(match.group()) if match else 0.0


def estimate_price(description: str) -> float:
    """Ask Claude for a fair price. Short prompt, parse a number."""
    user = f"How much does this cost?\n\n{description}\n\nPrice in dollars:"
    response = claude.messages.create(
        model=MODEL,
        max_tokens=1000,  # required; leaves room for a short thinking step
        system=SYSTEM,    # the system prompt is its own argument
        messages=[{"role": "user", "content": user}],
    )
    reply = next((b.text for b in response.content if b.type == "text"), "")
    return get_price(reply)


if __name__ == "__main__":
    demo = "Sony WH-1000XM5 wireless noise-cancelling headphones, brand new"
    print(f"Model: {MODEL}")
    print(f"Estimate for: {demo}")
    print(f"  -> ${estimate_price(demo):.2f}")
