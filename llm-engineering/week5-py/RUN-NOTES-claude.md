# Run notes: Claude version (2026-12-15)

What ran, on Windows, Python 3.14 (uv), with the key loaded only for the run (`uv run --env-file ...`):

| Step | Command | Result |
|------|---------|--------|
| deps | `UV_NATIVE_TLS=1 uv add anthropic langchain-anthropic langchain-huggingface sentence-transformers` | OK (pulls torch CPU; large download) |
| ingest | `uv run python src/ingest_claude.py` | OK: 3 docs, 6 chunks, 6 vectors of 384 dims in `chroma_db_claude/`. The HF model downloaded without TLS problems; no key needed |
| ask | `uv run python src/rag_claude.py` | "Avery Lancaster is the CEO of Insurellm." (correct, `about.md`) |
| ask | `... rag_claude.py "How much does Carllm cost?"` | "Carllm is priced at $199 per month per seat for carriers." (correct, `products.md`) |
| ask | `... rag_claude.py "Who won the IIOTY award in 2023?"` | "Maxine Thompson won ... for reducing model inference latency by 40%." (correct, `employees.md`) |

Model: `claude-haiku-5-5` through `langchain-anthropic` 1.9 `ChatAnthropic(model=..., max_tokens=1000)`.
I checked the outgoing request: with no `temperature` argument, ChatAnthropic sends none
(only `model` and `max_tokens`), and the API accepts it. truststore was not needed.

Notes
- `config_claude.py` has no SSL shim (the shim in `config.py` would break real HTTPS certificate checks).
- The Ollama version (`ingest.py`, `rag.py`) was not changed and was not re-run here.
- Cost: 3 small Haiku calls.
