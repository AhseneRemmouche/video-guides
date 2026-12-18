# RUN-NOTES · what was verified, and how (2026-12-18)

| Check | Command | Result |
|---|---|---|
| Types | `npm run typecheck` | no errors, OpenAI and Claude versions |
| Whole request flow, offline | `npm run test:fake` (Node 24, real OPA 1.23.2) | 15 checks pass; 40 audit entries; an edit is detected; the hash equals the Python version's for the same entry |
| Claude and Gemini, real API | `agent-ts/claude/src/llm.ts`: handoff, tool selection, final answer | all correct |
| Docker image | `docker build` of `agent-ts/` | built |
| Live with real containers | Keycloak, SPIRE, OPA, Postgres, MLflow, Langfuse + this agent | SPIFFE ID fetched; real Keycloak tokens accepted; forced delete, Staging model and injection phrase blocked; 8 audit rows; traces accepted by Langfuse |

In the live run the MLflow versions were created by a script, and OpenMetadata was not running, so the data layer
reported "columns to mask: none" (it fails open, as in the course). A request that needs a model was not run live:
without a key it returned HTTP 500.

Not verified: the `jobs` container, OpenMetadata, the full stack together, `gpt-6-luna` and `openai/gpt-oss-20b`
(no OpenAI credits, no Groq key), macOS and Linux.
