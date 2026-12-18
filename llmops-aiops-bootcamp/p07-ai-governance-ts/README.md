# AI governance platform (TypeScript agent) · Project 7 of the LLMOps & AIOps Bootcamp guide

The same governance platform as `p07-ai-governance-py`, but the chat service in `agent-ts/` is TypeScript: Hono,
LangGraph.js, jose and pg. Everything around it is unchanged: Keycloak, SPIRE, OPA policies, OpenMetadata, MLflow,
Langfuse, the Streamlit dashboard. MLflow evaluation, cataloguing and the compliance report stay in Python, in a
container called `jobs`. Guide pages 24-28.

Based on the course repository data-guru0/AI-GOVERNANCE-PROJECT, commit 87a08af. The Agent Governance Toolkit and
Guardrails AI have no port here: `agent-ts/src/governance.ts` does the same two checks in a few lines.

## Test it without Docker or keys

Put the OPA program in `tools/` (`tools/opa.exe` on Windows, `tools/opa` elsewhere), then:

```sh
cd agent-ts
npm ci
npm run typecheck
npm run test:fake
```

## Run the whole platform

Needs Docker Desktop with about 16 GB of memory and Python 3 for the one small script.

```sh
python scripts/make_env.py               # creates .env, prints names only
# fill in OPENAI_API_KEY, GROQ_API_KEY and OPENMETADATA_ADMIN_PASSWORD in .env
docker compose -f docker-compose.yml -f docker-compose.ts.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.ts.yml logs -f jobs agent
```

Dashboard: http://localhost:8501. Wherever the course says `docker compose run --rm agent python ...`, use both `-f`
files and `jobs` instead of `agent`.

## Claude instead of OpenAI

Copy `agent-ts/claude/src/llm.ts` over `agent-ts/src/llm.ts`, copy `claude/agent/*` to `agent/` and
`claude/model-governance/*` to `model-governance/` (for the `jobs` container), and set `ANTHROPIC_API_KEY`.
