# RUN-NOTES: week7-py (honest record)

## Environment
- Windows 11, uv 0.11.7, uv-managed CPython 3.12.12.
- Local **Ollama** 0.40.18 at `http://localhost:11434`. Chat model **`llama3.2`** (3B);
  embedding model **`nomic-embed-text`**.
- Resolved packages: openai 3.61.0, chromadb 1.5.9, sqlalchemy 2.1.9, pydantic 2.14.4.
- **No paid APIs used.**
- `uv sync` needs `UV_NATIVE_TLS=1` on this machine (corporate TLS).
- `src/_ssl_localhost_patch.py` works around a Windows OpenSSL quirk in this Python build
  ("OPENSSL_Uplink ... no OPENSSL_Applink"). It is loaded **only** when the model URL is
  plain-HTTP localhost.
- Ollama ran on CPU here, so a script took between 15 seconds and 9 minutes.

## What was run, and what happened (real logs in `runs/`)

| Script | Result |
|---|---|
| `reasoning.py` | **Chain-of-Thought (CoT):** in the final run the direct answer was wrong (West) and CoT gave the right region (north), although its arithmetic double-subtracted the returns. An earlier run answered north both ways. **ReAct:** looked up all three regions and computed exact numbers with the calculator tool, then ended with `Final Answer: 29040` instead of a region name. The first run, with an 8-step limit, ran out of steps. **Refinement:** v1–v3 failed the Pydantic check; v4 (context + example) passed with gluten flagged (calories was 0 in one run). |
| `test_fix_loop.py` | llama3.2 did **not** reach 7/7 passing tests in 4 attempts (2 failures, then 4 errors). The loop correctly refused to accept broken code. A run with a larger local model (gemma4) was planned, but the system stopped it for low memory. |
| `sql_agent.py` | 3 of 3 read questions answered correctly with JOIN / GROUP BY SQL (checked by hand). For "Delete all orders from Dan" the model wrote `DELETE` three times, and the read-only guard blocked every attempt. No data changed. |
| `agentic_rag.py` | **Agentic RAG:** the first retrieval was graded relevant, so no rewrite was needed; the answer was correct (14 days, 10% fee). **Multi-agent RAG v1** (`agentic_rag_v1_vague_brief.txt`): the product specialist dropped the desk weight and the verdict was wrong. **v2** (focused briefs): the product specialist reported 32 kg, but the policy specialist's top-2 retrieval missed the furniture-fee chunk, and the synthesizer still answered "no fee". |
| `memory.py session1/2` | Facts, rules and an episode were stored in `memory.db`. A **new process** recalled them and answered within the 3-bullet rule, respecting vegetarian and no peanuts. llama3.2 dropped the "cooks for two" fact. |
| `evaluate.py` | The first run crashed: the model sent an extra `times` argument (`evaluate_v1_crash.txt`). The harness now tolerates bad calls and scores them at step level. Final run: response 1/3, trajectory 2/3. |
| `shared_state.py` | Without coordination, 9 desks were promised from 6 (OVERSOLD). With a version check and retry, conflicts were detected, and promised + left = 6. |

## Not done
- No paid model, so there is no comparison with a frontier model.
- The gemma4 run of the test-fix loop was stopped because the system ran low on memory.
