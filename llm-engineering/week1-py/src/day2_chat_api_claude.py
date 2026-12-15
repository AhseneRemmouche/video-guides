# Day 2 - Calling a model's API two ways, with Claude (Anthropic).
# The original lab talks to a LOCAL Ollama model through the OpenAI-compatible
# endpoint. This version makes the same two calls to Claude's own Messages API:
#   1) a raw requests.post to https://api.anthropic.com/v1/messages
#   2) the same call through the anthropic client library
# Needs ANTHROPIC_API_KEY in .env (a fraction of a cent per run).

import os

import anthropic
import requests
import truststore
from dotenv import load_dotenv

# Networks that inspect HTTPS (many offices) need the computer's own certificate store;
# truststore makes requests use it. Harmless on a home network.
truststore.inject_into_ssl()

load_dotenv(override=True)

MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")

PROMPT = "Tell me a fun fact in one short sentence."

# --- 1. Raw HTTP endpoint -----------------------------------------------------
# This is all the anthropic library does under the hood: an HTTPS POST with JSON.
headers = {
    "x-api-key": os.environ["ANTHROPIC_API_KEY"],  # Claude uses x-api-key, not "Authorization: Bearer"
    "anthropic-version": "2023-06-01",  # the API version header is required
    "content-type": "application/json",
}
payload = {
    "model": MODEL,
    "messages": [{"role": "user", "content": PROMPT}],
    "max_tokens": 1000,  # room for Claude's thinking plus the answer
}
response = requests.post("https://api.anthropic.com/v1/messages", headers=headers, json=payload)
raw_reply = next(b["text"] for b in response.json()["content"] if b["type"] == "text")
print("--- 1. raw requests.post ---")
print(raw_reply)

# --- 2. The same call with the anthropic client library ----------------------
# The library is a thin wrapper around the call above; it reads ANTHROPIC_API_KEY itself.
client = anthropic.Anthropic()
message = client.messages.create(
    model=MODEL,
    messages=[{"role": "user", "content": PROMPT}],
    max_tokens=1000,
)
print("\n--- 2. anthropic client library ---")
print(next(b.text for b in message.content if b.type == "text"))
