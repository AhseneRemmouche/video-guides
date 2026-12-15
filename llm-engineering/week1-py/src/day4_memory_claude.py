# Day 4 - The illusion of memory, with Claude (Anthropic).
# Every call to an LLM is stateless: it remembers nothing between calls. We create
# the feeling of memory by sending the whole conversation back every time.

import os

import anthropic
from dotenv import load_dotenv

load_dotenv(override=True)

MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment


def ask(messages):
    # Claude takes the system prompt as a separate argument: the first message is the
    # system one, so pass it as system= and send the rest as the conversation.
    response = client.messages.create(
        model=MODEL,
        system=messages[0]["content"],
        messages=messages[1:],
        max_tokens=1000,  # room for Claude's thinking plus the answer
    )
    return next(b.text for b in response.content if b.type == "text")


# First call: we tell it our name.
print("--- Call 1: introduce myself ---")
print(ask([
    {"role": "system", "content": "You are a helpful assistant. Answer in one short sentence."},
    {"role": "user", "content": "Hi! I'm Ed!"},
]))

# Second call, on its own: it has no idea who we are - call 1 is forgotten.
print("\n--- Call 2: ask my name with NO history (it forgets) ---")
print(ask([
    {"role": "system", "content": "You are a helpful assistant. Answer in one short sentence."},
    {"role": "user", "content": "What's my name?"},
]))

# Fix: replay the whole conversation, including the assistant's earlier reply.
print("\n--- Call 3: ask my name WITH history replayed (it remembers) ---")
print(ask([
    {"role": "system", "content": "You are a helpful assistant. Answer in one short sentence."},
    {"role": "user", "content": "Hi! I'm Ed!"},
    {"role": "assistant", "content": "Hi Ed! How can I help you today?"},
    {"role": "user", "content": "What's my name?"},
]))
