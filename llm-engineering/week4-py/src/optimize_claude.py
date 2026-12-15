"""Week 4: Python -> C++ code optimizer, Claude edition (no OpenAI key, no Ollama).

The same "code optimizer" as optimize.py: feed a slow piece of Python to a model
and ask it to rewrite it as fast C++. Here the model is Claude, the frontier model
the course compares with GPT. In the course the C++ is then compiled and timed
against the Python; here we only *generate* the C++ (see compile_note.py).
"""

import os
import re
from dotenv import load_dotenv
import anthropic

load_dotenv(override=True)

# claude-sonnet-5-5 stands in for the course's frontier GPT / Claude 3.5 Sonnet.
# Try claude-opus-5-5 (strongest) or claude-haiku-5-5 (cheapest) via .env.
MODEL = os.getenv("CLAUDE_OPTIMIZE_MODEL", "claude-sonnet-5-5")

# Reads ANTHROPIC_API_KEY from the environment (.env).
client = anthropic.Anthropic()

SYSTEM_PROMPT = "Rewrite this Python in C++ for maximum speed; reply with only the C++ code."

# A deliberately slow sample: an O(n) Python loop summing numbers.
SAMPLE_PYTHON = """\
def sum_to(n):
    total = 0
    for i in range(1, n + 1):
        total += i
    return total

print(sum_to(100_000_000))
"""


def strip_fences(text: str) -> str:
    """Remove a leading ```cpp / ``` fence and a trailing ``` fence."""
    text = re.sub(r"^\s*```(?:cpp|c\+\+)?\s*\n", "", text)
    text = re.sub(r"\n?```\s*$", "", text)
    return text.strip()


def optimize(python_code: str, model: str = MODEL) -> str:
    """Stream a C++ rewrite of `python_code` from Claude and return it."""
    chunks = []
    with client.messages.stream(
        model=model,
        max_tokens=8000,                 # required; room for thinking + the code
        system=SYSTEM_PROMPT,            # the system prompt is its own argument
        messages=[{"role": "user", "content": python_code}],
    ) as stream:
        for piece in stream.text_stream:  # text only (thinking blocks are skipped)
            print(piece, end="", flush=True)
            chunks.append(piece)
    print()
    return strip_fences("".join(chunks))


if __name__ == "__main__":
    print(f"Model: {MODEL}  (Anthropic API)")
    print("--- Python to optimize ---")
    print(SAMPLE_PYTHON)
    print("--- Streaming C++ from the model ---")
    cpp = optimize(SAMPLE_PYTHON)
    print("\n--- Cleaned C++ ---")
    print(cpp)
