# RUN-NOTES · TypeScript port (2026-12-16, Windows 11, Node 24, Docker 29.5)

What was ported: the course's `app/*.py` (commit `6739f7f` of `data-guru0/AI-Security-Project`), one file per Python file,
with the same routes, JSON bodies, Redis keys, SQL, prompts and thresholds. Unchanged course files: `index.html`,
`pyrit_dashboard/`, `terraform/main.tf`, `.github/workflows/deploy.yml`, `bootstrap.*`. `tensorzero/` is the
"runs today" version (no `weight`, image pinned to 2026.6.0); `tensorzero-claude/` is the Claude + Gemini variant.

## Deliberate differences from the Python code
- The gateway reply is read from the first `text` block (the Python track has the same one-line fix).
- Cache keys use SHA-256 of the topic, not Python's per-process `hash()`, so containers agree on keys.
- One shared embedding pipeline (Python loads MiniLM twice); the blocking `XREADGROUP` uses its own Redis connection.
- The LangSmith JS client is async, so an unreachable LangSmith does not block the server.

## Commands and results
- `npm install`: OK (npm skipped the install scripts of onnxruntime-node, protobufjs and esbuild; everything still ran).
- `npx tsc --noEmit` and `npx tsc`: no errors.
- `npm run smoke` against `npm run dev` + `npm run fake-llm`, Redis 7 + pgvector/pg15 from `local/docker-compose.yml`:
  13/13 pass (`local/smoke-test-output.txt`).
- `npx tsx local/similarity.ts`: 0.945 / 0.939 / 0.874 / 0.834 / 0.045, identical to the Python (sentence-transformers)
  values (`local/similarity-output.txt`).
- One real job through the Claude + Gemini TensorZero gateway: done in 75.7 s, critic rejected the first draft once,
  862 words; judge scores relevance 0.9, completeness 0.2, hallucination_risk 0.2, overall_quality 0.5.
- `docker build -f app/Dockerfile .`: image builds (about 4 minutes, model prefetched).

## Not verified
Running the image on ECS, the real Bedrock guardrail, LangSmith uploads (no key), OpenAI/Groq.
