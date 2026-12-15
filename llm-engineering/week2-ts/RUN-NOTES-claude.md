# Run notes - Claude + Gemini scripts (week2-ts)

Date: 2026-12-15. Node with `@anthropic-ai/sdk` 1.3.0 and `@google/genai` 3.9.0
(`npm install`; `npx tsc --noEmit -p tsconfig.json` passes with the new files).
Keys were loaded for the run only with `node --env-file=<file outside the project> --import tsx ...`;
no key is stored in this project.

| Script | Models | Outcome |
|---|---|---|
| `src/day4_tools_claude.ts` | claude-haiku-5-5 | OK: offline tool check, then Claude called `get_ticket_price` for Tokyo; reply "A return ticket to Tokyo costs $1,400." |
| `src/day5_multimodal_claude.ts` | claude-haiku-5-5, gemini-3.8-flash-lite-tts, gemini-3.5-flash-lite, gemini-3.1-flash-image | Tool loop OK. **TTS OK**: `outputs/day5-reply.wav` (~177 KB WAV). **Transcription OK** (matched the reply). **Image NOT generated**: 429 "limit: 0 ... on Free Tier" - image models need billing on the Google AI Studio project; caught and reported. Unlike Python, the JS SDK gave up after its own retries (about 30 s). |
| `src/day1_apis_claude.ts` | claude-haiku-5-5, claude-sonnet-5-5, gemini-3.5-flash-lite | First run: Claude parts OK, Gemini **503 UNAVAILABLE** (high demand). Re-run: everything OK, incl. the Gemini-vs-Claude chat. |
| `src/day3_chatbot_claude.ts` | claude-haiku-5-5 | OK: one hat-shop reply. |

## Field names checked in the installed `@google/genai` types

The Interactions API uses snake_case in JS too: `response_format: { type: "audio" }`,
`generation_config: { speech_config: [{ voice: "Charon" }] }`, and on the result
`interaction.output_audio?.data`, `interaction.output_image?.data` / `.mime_type`.
`tsc` accepts these as written.

## Not run

- `server/index_claude.ts` (`npm run api:claude`) was type-checked, not started.
- The OpenAI originals were not run (no OpenAI account).
