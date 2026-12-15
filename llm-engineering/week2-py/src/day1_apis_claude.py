"""Day 1 - "multiple providers" with Claude and Gemini (no OpenAI key).

Same three demos as day1_apis.py, but on hosted models instead of local
Ollama, and through each provider's own SDK (the anthropic package and the
google-genai package), so you see how their shapes differ:
  1. A plain completion from Claude and from Gemini.
  2. A streaming helper that prints Claude's tokens as they arrive.
  3. A short adversarial conversation: Gemini argues, Claude calms.
"""

from google.genai import types

from common_claude import GEMINI_MODEL, MODEL, banner, get_claude, get_gemini, text_of

claude = get_claude()
gemini = get_gemini()

MAX_TOKENS = 1000


def ask_claude(system, messages):
    """Claude: the system prompt is its own argument and max_tokens is required."""
    response = claude.messages.create(
        model=MODEL, max_tokens=MAX_TOKENS, system=system, messages=messages
    )
    return text_of(response)


def ask_gemini(system, messages):
    """Gemini: the assistant role is called "model" and text goes in "parts"."""
    contents = [
        {
            "role": "model" if m["role"] == "assistant" else "user",
            "parts": [{"text": m["content"]}],
        }
        for m in messages
    ]
    response = gemini.models.generate_content(
        model=GEMINI_MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system, max_output_tokens=MAX_TOKENS
        ),
    )
    return response.text


def stream_answer(system, messages):
    """Stream tokens from Claude, printing them as they arrive."""
    collected = ""
    with claude.messages.stream(
        model=MODEL, max_tokens=MAX_TOKENS, system=system, messages=messages
    ) as stream:
        for token in stream.text_stream:
            collected += token
            print(token, end="", flush=True)
    print()
    return collected


def multiple_providers():
    banner("1. Two providers answer the same prompt (Claude and Gemini)")
    system = "You are a helpful assistant."
    prompt = [
        {"role": "user", "content": "In one short sentence, say why Python is popular."}
    ]
    print(f"\n--- {MODEL} ---")
    print(ask_claude(system, prompt))
    print(f"\n--- {GEMINI_MODEL} ---")
    print(ask_gemini(system, prompt))


def streaming_demo():
    banner("2. Streaming helper (tokens printed as they arrive)")
    messages = [
        {"role": "user", "content": "Count from 1 to 5 and then say 'done'."}
    ]
    print(f"--- streaming from {MODEL} ---")
    stream_answer("You are a helpful assistant.", messages)


def adversarial_conversation(turns=3):
    banner(f"3. Adversarial conversation: {GEMINI_MODEL} (argues) vs {MODEL} (calms)")

    a_system = (
        "You are argumentative and snarky. You disagree with everything the "
        "other person says. Keep replies to ONE short sentence."
    )
    b_system = (
        "You are polite and calm. You try to agree and find common ground. "
        "Keep replies to ONE short sentence."
    )

    a_messages = ["Hi there."]
    b_messages = ["Hi."]

    def call_a():
        messages = []
        for a, b in zip(a_messages, b_messages):
            messages.append({"role": "assistant", "content": a})
            messages.append({"role": "user", "content": b})
        return ask_gemini(a_system, messages)

    def call_b():
        messages = []
        for a, b in zip(a_messages, b_messages):
            messages.append({"role": "user", "content": a})
            messages.append({"role": "assistant", "content": b})
        messages.append({"role": "user", "content": a_messages[-1]})
        return ask_claude(b_system, messages)

    print(f"{GEMINI_MODEL} (A): {a_messages[0]}")
    print(f"{MODEL} (B): {b_messages[0]}")

    for _ in range(turns):
        a_next = call_a()
        print(f"\n{GEMINI_MODEL} (A): {a_next}")
        a_messages.append(a_next)

        b_next = call_b()
        print(f"{MODEL} (B): {b_next}")
        b_messages.append(b_next)


if __name__ == "__main__":
    multiple_providers()
    streaming_demo()
    adversarial_conversation(turns=3)
