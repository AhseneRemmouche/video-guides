# Day 5 - The company brochure, Claude edition.
# A first taste of an "agentic" multi-step workflow, two LLM calls:
#   1) ask the model which links on the page are relevant, answering in JSON
#   2) ask it to write a short markdown brochure from the page contents
# Runs on the LOCAL fixture with Claude (Anthropic) - needs ANTHROPIC_API_KEY in .env.

import json
import os
from urllib.parse import urljoin

import anthropic
from dotenv import load_dotenv

from scraper import load_local

load_dotenv(override=True)

# The cheap, fast Claude model (it stands in for gpt-4o-mini / llama3.2).
MODEL = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")

client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY from the environment

HERE = os.path.dirname(os.path.abspath(__file__))
FIXTURE = os.path.join(HERE, "..", "fixtures", "sample.html")

# --- Step 1: ask the model which links matter, answering in strict JSON -------
link_system_prompt = """You are provided with a list of links found on a webpage. \
You can decide which of the links would be most relevant to include in a brochure \
about the company, such as an About page or a Careers/Jobs page.
Respond in JSON like this example:
{
    "links": [
        {"type": "about page", "url": "https://full.url/goes/here/about"},
        {"type": "careers page", "url": "https://another.full.url/careers"}
    ]
}
Do not include Terms of Service, Privacy, or email links."""


def get_links_user_prompt(website):
    user_prompt = f"Here is the list of links on the website of {website.url} - "
    user_prompt += (
        "please decide which of these are relevant web links for a brochure about "
        "the company, and respond with the full URL in JSON format. Do not include "
        "Terms of Service, Privacy, or email links.\n"
    )
    user_prompt += "Links (some might be relative links):\n"
    user_prompt += "\n".join(website.links)
    return user_prompt


def get_links(website):
    # Claude has no JSON-mode switch: the prompt shows the JSON shape and we ask for JSON only.
    response = client.messages.create(
        model=MODEL,
        system=link_system_prompt + "\nRespond only with the JSON, no other text.",
        messages=[{"role": "user", "content": get_links_user_prompt(website)}],
        max_tokens=1000,  # room for Claude's thinking plus the answer
    )
    text = next(b.text for b in response.content if b.type == "text").strip()
    text = text.removeprefix("```json").removeprefix("```").removesuffix("```")  # drop a code fence, if any
    return json.loads(text)


# --- Step 2: write the brochure -----------------------------------------------
brochure_system_prompt = (
    "You are an assistant that analyzes the contents of a company website and "
    "creates a SHORT brochure about the company for prospective customers, "
    "investors and recruits. Respond in markdown. Keep it under 150 words. "
    "Include company culture, customers and careers if you have the information."
)


def main():
    website = load_local(FIXTURE)
    print(f"Landing page: {website.title}")
    print(f"Found {len(website.links)} links on the page.\n")

    # Step 1
    print("--- Step 1: model picks relevant links (JSON) ---")
    links = get_links(website)
    print(json.dumps(links, indent=2))

    # Resolve the chosen links to absolute URLs (offline: we just show them).
    chosen = [urljoin(website.url, item["url"]) for item in links.get("links", [])]
    print("\nResolved chosen URLs:")
    for url in chosen:
        print(f"  {url}")

    # Step 2 - we only have the one local page, so we brief the model on it.
    user_prompt = (
        "You are looking at a company called Acme Robotics.\n"
        "Here are the contents of its landing page; use this to build a short "
        "brochure of the company in markdown.\n\n"
        + website.get_contents()
    )[:4000]

    print("\n--- Step 2: brochure ---")
    response = client.messages.create(
        model=MODEL,
        system=brochure_system_prompt,
        messages=[
            {"role": "user", "content": user_prompt},
        ],
        max_tokens=1000,  # room for Claude's thinking plus the answer
    )
    print(next(b.text for b in response.content if b.type == "text"))


if __name__ == "__main__":
    main()
