# Run notes - Claude version (2026-12-15)

- `npm install @anthropic-ai/sdk` (installed ^1.21.0), `npx tsc --noEmit -p tsconfig.json`: OK.
- `src/price_claude.ts` (claude-haiku-5-5, 3 few-shot examples), key loaded with
  `node --env-file=<file>` for the run only: the sample Quadcast microphone -> **$149.99**.
- `server/index_claude.ts` on port 8799: `POST /api/price {"description":"Stainless steel 12-cup
  programmable coffee maker"}` -> `{"price":49.99,"model":"claude-haiku-5-5"}`.
- Not run: the React page in a browser against the Claude API (same route and JSON as the OpenAI
  server, so no change was needed).
- Claude has no public fine-tuning API, so `FINE_TUNED_MODEL` has no Claude equivalent; `CLAUDE_MODEL`
  can switch to another Claude model.
