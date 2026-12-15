# Day 1 - Website Summarizer, Claude edition.
# Same idea as the course ("Reader's Digest of the internet"): it summarizes the
# LOCAL HTML fixture, but with Claude (Anthropic) instead of a local Ollama model.
# Needs ANTHROPIC_API_KEY in .env; one run costs a fraction of a cent.

import os

import anthropic
from dotenv import load_dotenv

from scraper import load_local

load_dotenv(override=True)

# The cheap, fast Claude model (it stands in for gpt-4o-mini / llama3.2).
MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")

# Reads ANTHROPIC_API_KEY from the environment.
client = anthropic.Anthropic()

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURE = os.path.join(HERE, "..", "fixtures", "sample.html")

system_prompt = (
    "You are an assistant that analyzes the contents of a website and provides a "
    "short summary, ignoring text that might be navigation related. Respond in markdown."
)


def user_prompt_for(website):
    user_prompt = f"You are looking at a website titled {website.title}\n"
    user_prompt += (
        "The contents of this website is as follows; please provide a short "
        "summary of this website in markdown. If it includes news or "
        "announcements, then summarize these too.\n\n"
    )
    user_prompt += website.text
    return user_prompt


def messages_for(website):
    # Claude takes the system prompt as a separate argument, so only the user turn is here.
    return [
        {"role": "user", "content": user_prompt_for(website)},
    ]


def main():
    website = load_local(FIXTURE)
    print(f"Scraped local fixture: {website.title}")
    print(f"({len(website.text)} chars of body text, {len(website.links)} links)\n")

    response = client.messages.create(
        model=MODEL,
        system=system_prompt,
        messages=messages_for(website),
        max_tokens=1000,  # room for Claude's thinking plus the answer
    )
    print("--- Summary ---")
    print(next(b.text for b in response.content if b.type == "text"))


if __name__ == "__main__":
    main()
