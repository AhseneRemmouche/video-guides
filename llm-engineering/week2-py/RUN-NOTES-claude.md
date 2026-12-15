# Run notes - Claude + Gemini scripts (week2-py)

Date: 2026-12-15. SDKs: anthropic 2.21.0, google-genai 3.9.0 (`uv sync`).
Keys were loaded from an env file outside the project for the run only
(`uv run --env-file <file> python ...`); no key is stored in this project.

| Script | Models | Outcome |
|---|---|---|
| `src/day1_apis_claude.py` | claude-haiku-5-5, gemini-3.5-flash-lite | OK: both providers answered, Claude streamed 1-5 "done", 3-round Gemini-vs-Claude chat. One earlier run stopped with a Gemini **503 UNAVAILABLE** ("high demand"); a re-run passed. Output: `out/day1_apis_claude.txt`. |
| `src/day3_chatbot_claude.py` | claude-haiku-5-5 | OK: 3 turns, turn 2 correctly recalls "60% off" from history. `out/day3_chatbot_claude.txt`. |
| `src/day4_tools_claude.py` | claude-haiku-5-5 | OK: Claude emitted a `tool_use` for London, the tool ran, final answer "$799". `out/day4_tools_claude.txt`. |
| `src/day5_multimodal_claude.py` | claude-haiku-5-5, gemini-3.1-flash-image, gemini-3.8-flash-lite-tts, gemini-3.5-flash-lite | Tool loop OK. **Image: NOT generated** - 429 "limit: 0 ... on Free Tier": image models need billing on the Google AI Studio project. **TTS OK** (WAV, RIFF header, ~186 KB, saved as `outputs/day5_reply.wav`). **STT OK** - the WAV was transcribed back to the exact reply. `out/day5_multimodal_claude.txt`. |

## Things found while running

- The first image attempt hung: the 429 carries a `Retry-After` of about 60 000 s
  and the Interactions client waits for it before retrying. A per-call `timeout`
  did not stop that. Fix in `artist()`: a client created with
  `http_options={"api_version": "v1beta", "retry_options": {"attempts": 1}}`,
  so the 429 is raised at once and caught.
- `max_tokens` is 1000 in every Claude call: with a small budget
  `claude-haiku-5-5` can spend it all on thinking and return no text block.
- A Claude conversation that contains `tool_use`/`tool_result` blocks was also
  accepted WITHOUT `tools=` on the second call (checked live); the scripts pass
  `tools` anyway so Claude could ask for another price.
- No certificate workaround (truststore) was needed for these runs.

## Not run

- The Ollama originals (`day1_apis.py` etc.) were not re-run; unchanged.
- The page notebooks with Gradio were checked with Gradio stubbed out (the model
  calls ran for real), not in a browser.
