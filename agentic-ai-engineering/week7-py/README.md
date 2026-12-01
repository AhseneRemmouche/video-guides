# Week 7 (bonus, Python): the missing agentic topics

A bonus week for the Agentic AI Engineering guide. It covers the topics from
Udacity's Agentic AI Nanodegree that Ed Donner's course does not teach directly.
Each script is plain Python + the `openai` SDK, so you can see the mechanism
without a framework hiding it. Everything runs with **no paid key** against a
local **Ollama** server.

| Script | Topic |
|---|---|
| `src/reasoning.py` | Chain-of-Thought vs a direct answer, a hand-written **ReAct** loop (Thought / Action / Observation), and step-by-step **prompt refinement** checked by Pydantic |
| `src/test_fix_loop.py` | The AI writes a function, **unit tests** judge it, and the failures go back to the AI until all tests pass |
| `src/sql_agent.py` | A **text-to-SQL** database agent: SQLAlchemy + SQLite, schema introspection, read-only guard, self-correction on SQL errors |
| `src/agentic_rag.py` | **Agentic RAG** (grade the retrieved chunks, rewrite the query, retry) and **multi-agent RAG** (specialist retrievers + a synthesizer), with ChromaDB |
| `src/memory.py` | **Long-term memory** of three kinds (semantic, episodic, procedural) stored in SQLite, used in a second session |
| `src/evaluate.py` | **Agent evaluation** at three levels: response, step and trajectory, plus system metrics |
| `src/shared_state.py` | Several agents on **one shared resource**: a race condition that oversells, then version checks that catch and resolve conflicts |
| `src/llm.py` | The shared client (Ollama by default; set `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `MODEL` in `.env` to switch) |

## Run it

```bash
ollama pull llama3.2
ollama pull nomic-embed-text      # embeddings for RAG and memory

UV_NATIVE_TLS=1 uv sync           # UV_NATIVE_TLS=1 only behind a corporate TLS proxy
uv run python src/reasoning.py
uv run python src/test_fix_loop.py
uv run python src/sql_agent.py
uv run python src/agentic_rag.py
uv run python src/memory.py session1
uv run python src/memory.py session2
uv run python src/evaluate.py
uv run python src/shared_state.py
```

`runs/` holds the real output of each script from the verification run.
See `RUN-NOTES.md` for what happened and what a small local model gets wrong.
