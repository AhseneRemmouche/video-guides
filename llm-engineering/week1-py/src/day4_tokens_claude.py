# Day 4 - Counting tokens with Claude.
# tiktoken is OpenAI's tokenizer. Claude's tokenizer is not published, so there is no
# local equivalent that shows token ids. Instead the Anthropic API has a token-counting
# endpoint: you send the messages and it answers with the number of input tokens.
# It IS an API call (needs ANTHROPIC_API_KEY), but it does not run the model and is free.

import anthropic
from dotenv import load_dotenv

load_dotenv(override=True)

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment
MODEL = "claude-haiku-5-5"


def count_tokens(text):
    result = client.messages.count_tokens(
        model=MODEL,
        messages=[{"role": "user", "content": text}],
    )
    return result.input_tokens


text = "Hi my name is Ed and I like banoffee pie"

tokens = count_tokens(text)
print(f"{len(text)} characters became {tokens} input tokens")
print("(the count includes a few tokens of message formatting around your text)\n")

# Common words are one token each; rare words are split into several pieces.
for word in ["pie", "banoffee", "antidisestablishmentarianism"]:
    print(f"{word!r}: {count_tokens(word)} tokens, same formatting overhead included")
