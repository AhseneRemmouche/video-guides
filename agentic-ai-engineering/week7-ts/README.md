# Week 7 (bonus, TypeScript): the missing agentic topics

The TypeScript versions of the Week 7 Python scripts. Same logic, same prompts,
the `openai` JS SDK, run with `tsx`. Defaults to a local **Ollama** server.

| Script | npm script | Topic |
|---|---|---|
| `src/reasoning.ts` | `npm run reasoning` | Chain-of-Thought, a ReAct loop, prompt refinement checked with zod |
| `src/testFixLoop.ts` | `npm run testfix` | AI writes TypeScript, `node:test` judges it, failures go back |
| `src/sqlAgent.ts` | `npm run sql` | Text-to-SQL agent on Node's built-in `node:sqlite` |
| `src/agenticRag.ts` | `npm run rag` | Agentic RAG + multi-agent RAG (tiny in-memory vector store instead of ChromaDB) |
| `src/memory.ts` | `npm run memory -- session1` then `-- session2` | Semantic / episodic / procedural memory in SQLite |
| `src/evaluate.ts` | `npm run evaluate` | Response, step and trajectory evaluation |
| `src/sharedState.ts` | `npm run shared` | Race condition vs version check + retry |

## Run it

Needs Node 22.5+ (for `node:sqlite`; Node 24 recommended) and Ollama with
`llama3.2` and `nomic-embed-text` pulled.

```bash
npm install
npm run typecheck
npm run shared
```
