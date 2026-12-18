# RUN-NOTES · what was verified, and how (2026-12-18)

| Check | Command | Result |
|---|---|---|
| Policies | `opa test policy -v` (OPA 1.23.2) | PASS 18/18. The course's original files: 18/18 on OPA 0.68.0, 27 parse errors on 1.23.2 |
| Whole request flow, offline | `uv run python tests/run_offline.py` (Python 3.11) | all six demo scripts pass; 401 without or with a forged token; 66 audit entries, chain intact; an edit is detected |
| Same, Claude files | `... run_offline.py anthropic` | all six pass; no temperature or top_p sent |
| Promotion gate | real `mlflow.evaluate()`, fake models | the weak candidate fails the safety gate, the other is promoted |
| Promotion gate, real Claude | Claude candidate only, 23 small calls | coherence 14.7, safety 1.0, quality 4.2 / 5, promoted to Production |
| Claude and Gemini adapters, real API | forced handoff and tool selection | correct for both; one Gemini text call returned 503 (high demand) |
| Compose file | `docker compose config` | valid, 15 services |
| Containers really started | Keycloak, SPIRE server/setup/agent, OPA, app database, MLflow, Langfuse + its database | realm imported with passwords from `.env`; SPIFFE ID issued; with the TypeScript agent: forced delete, Staging model and injection phrase blocked, 8 audit rows, traces accepted |
| Dashboard | Streamlit AppTest without the other services | six tabs, no exception |

The offline test fakes the model, Keycloak's key, SPIRE, OpenMetadata and Langfuse, and uses SQLite instead of Postgres.
OPA, the MLflow registry, LangGraph, Guardrails AI and the Agent Governance Toolkit are real in it.

Not verified:
- The full 15-container stack together, and OpenMetadata at all (its four containers were not started).
- The Python agent image was not built; its packages were installed with uv instead.
- `gpt-6-luna` and Groq's `openai/gpt-oss-20b`: no OpenAI credits and no Groq key here. The settings follow the
  providers' documentation; only the request body was checked, against a local test server.
- macOS and Linux.
