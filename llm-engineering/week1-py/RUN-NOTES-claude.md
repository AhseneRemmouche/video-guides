# Run notes: the Claude scripts (week1-py)

Run on 2026-12-15 against the live Anthropic API, Windows 11, `uv run` with CPython 3.14.9,
`anthropic` 2.21.0 (`google-genai` 3.9.0 and `truststore` 0.10.5 also installed). The keys were
loaded from a local env file for the run only (`uv run --env-file <file> python ...`); no key is
stored in this project. Model: `claude-haiku-5-5` for every call. Full (key-masked) outputs are in
`out/*_claude.txt`.

| Script | Result |
| --- | --- |
| `src/day1_summarize_claude.py` | OK. Scraped the fixture (812 chars, 6 links), returned a Markdown summary of Acme Robotics with both news items. |
| `src/day5_brochure_claude.py` | OK. Call 1 returned valid JSON (about, careers, contact, plus the Twitter link); call 2 wrote a ~130-word Markdown brochure. |
| `src/day2_chat_api_claude.py` | OK. Raw `requests.post` to `/v1/messages` and the `anthropic` client both returned a one-sentence fun fact. |
| `src/day4_tokens_claude.py` | OK. 40 characters = 26 input tokens (including message formatting); "pie" 10, "banoffee" 12, "antidisestablishmentarianism" 19. |
| `src/day4_memory_claude.py` | OK. Call 2 did not know the name; call 3 (history replayed) answered "Your name is Ed." |

## What we learned while running

- **The model thinks before it answers.** `claude-haiku-5-5` returned a `thinking` block before the
  `text` block. With the original small `max_tokens` (300 for the link call) the thinking used the
  whole budget and no text block came back (`StopIteration`). All calls now use `max_tokens=1000`,
  and the reply is read with `next(b.text for b in response.content if b.type == "text")`.
  (Passing `thinking={"type": "disabled"}` also worked in a test call and skips the thinking; the
  scripts do not use it, to stay close to the guide's conventions.)
- **No JSON mode.** The link call asks for "only the JSON" in the system prompt and strips a code
  fence if one appears. Haiku returned clean JSON.
- **Certificates.** On this office network, plain `requests` failed with
  `CERTIFICATE_VERIFY_FAILED` (the `anthropic` client itself worked). `day2_chat_api_claude.py`
  therefore calls `truststore.inject_into_ssl()` so `requests` uses the Windows certificate store;
  it is harmless on other networks. `truststore` was added to `pyproject.toml`.
- Not run here: nothing in Week 1 uses Gemini (`GOOGLE_API_KEY` is only listed for later weeks).
