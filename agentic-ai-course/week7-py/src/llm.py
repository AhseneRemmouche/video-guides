"""One shared OpenAI client for every Week 7 script.

By default it talks to a local Ollama server (no paid key). Set OPENAI_BASE_URL,
OPENAI_API_KEY and MODEL in a .env file to use OpenAI or any compatible provider.
"""
import json
import os

from dotenv import load_dotenv
load_dotenv(override=True)

BASE_URL = os.getenv("OPENAI_BASE_URL", "http://localhost:11434/v1")
if BASE_URL.startswith(("http://localhost", "http://127.0.0.1")):
    import _ssl_localhost_patch  # noqa: F401  (Windows OpenSSL quirk, see that file)

from openai import OpenAI  # imported after the patch on purpose
API_KEY = os.getenv("OPENAI_API_KEY", "ollama")  # Ollama ignores the key
MODEL = os.getenv("MODEL", "llama3.2")
EMBED_MODEL = os.getenv("EMBED_MODEL", "nomic-embed-text")

client = OpenAI(base_url=BASE_URL, api_key=API_KEY)


def chat(messages, temperature=0.0, **kwargs) -> str:
    """Send a list of messages, return the reply text."""
    response = client.chat.completions.create(
        model=MODEL, messages=messages, temperature=temperature, **kwargs
    )
    return response.choices[0].message.content or ""


def ask(prompt: str, system: str | None = None, **kwargs) -> str:
    """One-shot helper: optional system prompt + one user prompt."""
    messages = [{"role": "system", "content": system}] if system else []
    messages.append({"role": "user", "content": prompt})
    return chat(messages, **kwargs)


def ask_json(prompt: str, system: str | None = None) -> dict:
    """Ask for a JSON object (JSON mode) and parse it."""
    text = ask(prompt, system, response_format={"type": "json_object"})
    return json.loads(text)


def embed(texts: list[str]) -> list[list[float]]:
    """Turn texts into embedding vectors (nomic-embed-text on Ollama)."""
    response = client.embeddings.create(model=EMBED_MODEL, input=texts)
    return [item.embedding for item in response.data]
