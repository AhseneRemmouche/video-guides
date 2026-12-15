# Run notes: the Claude scripts (week1-ts)

Run on 2026-12-15 against the live APIs, Windows 11, Node v24.22.1 with `tsx`,
`@anthropic-ai/sdk` 1.21.0 and `@google/genai` 3.9.0. Keys were loaded for the run only with
`npx tsx --env-file=<file> ...`; no key is stored in this project. `npm run typecheck`
(`tsc --noEmit`) passes with all the `*_claude.ts` files and `server/index_claude.ts`.
Key-masked outputs are in `out/*_claude.txt`.

| Script | Result |
| --- | --- |
| `src/day1_summarize_claude.ts` | OK. Key check passed; summarized the live edwarddonner.com page in Markdown (`claude-haiku-5-5`). |
| `src/day5_brochure_claude.ts` | OK. Link JSON parsed, the linked pages were fetched, and the HuggingFace brochure streamed to the terminal. |
| `src/day4_memory_claude.ts` | OK. Forgot the name on call 2, remembered it on call 3. |
| `src/day4_tokens_claude.ts` | OK. 26 input tokens for the sentence; 10 / 12 / 19 for the three single words (the counting endpoint is free). |
| `src/day2_chat_api_claude.ts` | OK. Raw `fetch` to `/v1/messages`, the Anthropic SDK, Gemini (`gemini-3.5-flash-lite` through `@google/genai`) and the local Ollama `llama3.2` (native `/api/chat`) all answered. On a first attempt the Ollama step hung for minutes while the local model loaded; the second run finished within 45 s. |
| `server/index_claude.ts` | OK. `POST /api/summarize` returned a summary, `POST /api/brochure` streamed Markdown, and with no `ANTHROPIC_API_KEY` the route returned the 400 JSON error. |

Notes:

- `claude-haiku-5-5` returns a `thinking` block before its text, so every call sets
  `max_tokens` to 1000 (2000 for the streamed brochure) and reads the first `text` block.
- No `NODE_OPTIONS=--use-system-ca` was needed: Node's `fetch` reached both APIs directly here.
- `npm install` warned that `protobufjs` (a dependency of `@google/genai`) had its postinstall
  script blocked by `allowScripts`; Gemini text generation worked without it.
