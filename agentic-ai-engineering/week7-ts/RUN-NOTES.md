# RUN-NOTES: week7-ts (honest record)

- Node 24.22.1, TypeScript 5.x, tsx, the `openai` 4.x JS SDK, zod. SQLite comes from Node's built-in `node:sqlite`.
- `npm run typecheck`: **passes** (all 8 files).
- **Run against local Ollama (llama3.2):** `npm run shared`. Without coordination it promised 9 of 6 desks
  (OVERSOLD). With a version check and retry it caught 3 conflicts and stayed consistent at 6.
- **Type-checked but not run** (to save time and RAM on a CPU-only laptop): reasoning, testfix, sql, rag,
  memory, evaluate. They mirror the Python scripts line for line, and the Python versions were run (see
  `../week7-py/RUN-NOTES.md`).
- Differences from Python:
  - `agenticRag.ts` uses a tiny in-memory vector store (cosine similarity) instead of ChromaDB.
  - `sqlAgent.ts` and `memory.ts` use `node:sqlite` instead of SQLAlchemy / `sqlite3`.
  - `testFixLoop.ts` asks for TypeScript and judges it with `node:test` through tsx.
