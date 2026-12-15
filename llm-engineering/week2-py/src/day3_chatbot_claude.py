"""Day 3 - a chatbot that keeps conversation history (Claude version).

Same chat(message, history, system) function and scripted conversation as
day3_chatbot.py, but the calls go to Anthropic's Claude instead of local
Ollama. Needs ANTHROPIC_API_KEY in .env.
"""

from common_claude import MODEL, banner, get_claude, text_of

claude = get_claude()

MAX_TOKENS = 1000

SYSTEM = (
    "You are a helpful assistant in a clothes store. Keep answers to one short "
    "sentence. Hats are 60% off and most other items are 50% off."
)


def chat(message, history, system):
    """history is a list of {'role','content'} dicts (prior turns)."""
    messages = list(history)  # only user/assistant turns: no system message
    messages.append({"role": "user", "content": message})
    response = claude.messages.create(
        model=MODEL, max_tokens=MAX_TOKENS, system=system, messages=messages
    )
    return text_of(response)


def run_scripted_conversation():
    banner("Scripted 3-turn conversation (shows history is kept)")

    history = []
    scripted_turns = [
        "Hi, I'm looking for a hat.",
        "How much discount did you say hats have?",
        "Great - and what about a scarf then?",
    ]

    for turn in scripted_turns:
        print(f"\nUSER: {turn}")
        reply = chat(turn, history, SYSTEM)
        print(f"BOT : {reply}")
        # append both sides so the next turn has full context
        history.append({"role": "user", "content": turn})
        history.append({"role": "assistant", "content": reply})

    print("\n--- Note ---")
    print(
        "Turn 2 ('How much discount did you say') only makes sense because the "
        "bot still sees turn 1 in history. That is the context being kept."
    )


if __name__ == "__main__":
    run_scripted_conversation()
