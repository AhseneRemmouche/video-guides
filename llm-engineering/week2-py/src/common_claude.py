"""Shared helpers for the Week 2 Claude + Gemini scripts (no OpenAI key).

Same job as common.py, but for hosted models instead of local Ollama:
Anthropic's Claude for text, chat and tools, Google's Gemini for a second
text model plus image and audio. The keys come from .env (ANTHROPIC_API_KEY
and GOOGLE_API_KEY); never write a key in the code.
"""

import os

import anthropic
from dotenv import load_dotenv
from google import genai

load_dotenv(override=True)

MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")


def get_claude():
    """Return an Anthropic client (it reads ANTHROPIC_API_KEY)."""
    return anthropic.Anthropic()


def get_gemini():
    """Return a Gemini client (it reads GOOGLE_API_KEY).

    API version v1beta is needed for the Interactions API that Day 5 uses for
    text-to-speech and image generation; plain text calls work on it too.
    """
    return genai.Client(http_options={"api_version": "v1beta"})


def text_of(response):
    """Claude replies with a list of content blocks; join the text ones."""
    return "".join(block.text for block in response.content if block.type == "text")


def banner(title):
    line = "=" * 70
    print(line)
    print(title)
    print(line)
