# Project 8 · Gateway service in TypeScript (Node + Hono)

A port of the course's `services/gateway` (Python/FastAPI) to Node + TypeScript: it checks GitHub's
`X-Hub-Signature-256` HMAC and forwards the raw body to the webhook service. It exposes `/health` and Prometheus
`/metrics` with the same metric names as `prometheus-fastapi-instrumentator`, so the course's Grafana dashboard
and Kubernetes probes work unchanged.

Only the gateway is ported. The other four services (webhook, orchestrator, reviewer, learner) use SQLAlchemy,
Alembic, Celery and LangGraph and stay in Python: take them from `p08-pr-reviewer-py`.

```sh
cd services/gateway
npm install
npm test            # node:test, a fake webhook service on a random port
npm run typecheck   # tsc --noEmit
npm run build && GITHUB_WEBHOOK_SECRET=change-me WEBHOOK_SERVICE_URL=http://localhost:8001 npm start
```

Swap it into the Python project: replace `services/gateway/` with this folder. The Dockerfile expects the repo root
as build context (`docker build -f services/gateway/Dockerfile .`), like the Python ones. In
`.github/workflows/service-ci.yml` the `test` job installs Python; for this service use `.github/workflows/gateway.yml`
from this folder (Node 24, `npm ci`, type-check, `npm test`); its build-and-push and deploy jobs are the same as the course's.

Local settings: copy `.env.example` to `.env` (placeholders only) or set the variables in your shell.
