# Project 9 · Secure research agent (Node + TypeScript)

The course's API service (`app/*.py`) ported to TypeScript: Express 5, LangGraph.js, node-redis (Streams, cache,
memory, rate limit), node-postgres + pgvector, the AWS SDK v3 (Secrets Manager, Bedrock `ApplyGuardrail`),
Transformers.js for the same `all-MiniLM-L6-v2` embeddings (384 numbers, same similarities as Python), pdfkit and
LangSmith. One file per Python file, same endpoints, same Redis keys, same SQL, same prompts. Everything else is
shared with the Python track and unchanged: `index.html`, `tensorzero/` (or `tensorzero-claude/`),
`pyrit_dashboard/` (Python), `terraform/main.tf`, `.github/workflows/deploy.yml` (it builds `app/Dockerfile`).

## Run it locally (free)

```sh
npm install
cp .env.example .env
docker compose -f local/docker-compose.yml up -d    # Redis 18379, Postgres + pgvector 18432
npm run fake-llm                                    # terminal 1: fake TensorZero on 18300
npm run dev                                         # terminal 2: API + page on http://127.0.0.1:18810/
npm run smoke                                       # terminal 3: 13 end-to-end checks
npm run typecheck
```

The first start downloads the embedding model (about 90 MB) into the Transformers.js cache.

## Real models with Claude + Gemini

Keys in `.env` (`ANTHROPIC_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY`), then
`docker compose -f local/docker-compose.yml --profile gateway up -d tensorzero` and `TENSORZERO_URL=http://localhost:18330`.

## Deploy

Exactly as the Python track: bootstrap, `terraform apply` with the two placeholders, fill the secret, add the two
GitHub secrets, push to `main`. `deploy.yml` builds `app/Dockerfile`, which here is a Node 24 image.
