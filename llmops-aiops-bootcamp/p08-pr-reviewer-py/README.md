# Project 8 · Automated GitHub Pull Request Reviewer (Python + uv)

The course's five-service AI code reviewer (gateway, webhook, orchestrator, reviewer, learner), its Alembic
migration, Kubernetes manifests, Terraform, GitHub Actions workflows, Prometheus/Grafana files and the RAGAS
evaluation job, as in the presenter's repo `data-guru0/GitHub-PR-Code-AI-Reviewer` (commit ec578db, 2026-05-05),
plus a local test setup that runs every service without AWS, OpenAI or GitHub.

Companion guide: page 34 of the LLMOps & AIOps Bootcamp guide ("Project 8 · Project Build").

## Folders

| Folder | What it is |
|---|---|
| `services/` | the five FastAPI services, exactly as in the course repo |
| `db/` | Alembic: `alembic.ini`, `migrations/env.py`, `migrations/versions/0001_initial.py` |
| `infra/k8s/` | 13 Kubernetes manifests (secret/configmap values replaced by placeholders, account id `123456789012`) |
| `infra/terraform/` | VPC, EKS, RDS, ElastiCache, ECR, S3 |
| `.github/workflows/` | reusable `service-ci.yml`, one caller per service, weekly `evaluate.yml` |
| `monitoring/` | `prometheus.yml`, `grafana-dashboard.json` |
| `scripts/` | RAGAS evaluation (`evaluate.py`, `Dockerfile`) |
| `claude/` | Claude versions of the files that call OpenAI (same paths: copy them over the originals) |
| `fixes/` | optional fixes for bugs found while testing (same paths) |
| `today/` | `scripts/Dockerfile` with the version pins it needs today |
| `tests/` | pytest suite + helper scripts and saved outputs (not part of the course) |

## Run the tests locally (no cloud, no paid API)

```sh
uv sync
docker run -d --name prr-pg -e POSTGRES_USER=user -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=codereviewer -p 55432:5432 postgres:15-alpine
docker run -d --name prr-redis -p 56379:6379 redis:7-alpine
uv run pytest -q
```

The tests run the real Alembic migration against PostgreSQL 15, call every service through FastAPI's TestClient,
fake GitHub with `respx` and fake the LLM with small stand-in clients (`tests/fakes.py`).

Run one service by hand (VS Code: Run and Debug, or):

```sh
cp .env.example .env          # then edit GITHUB_WEBHOOK_SECRET
cd services/webhook && uv run --env-file ../../.env uvicorn main:app --port 8001
```

Optional real calls (cost: a few cents): `uv run --env-file .env python tests/real_claude_review.py`
(needs `ANTHROPIC_API_KEY`).

## Use Claude instead of OpenAI

Copy `claude/services/orchestrator/graph.py` and `requirements.txt` over the originals, `claude/scripts/*` over
`scripts/`, and use `claude/infra/k8s/secret.yaml` + `evaluate-job.yaml` (they carry `ANTHROPIC_API_KEY`).

## Deploy (as the course does)

Follow the guide's page 34 (or the course README phases 3-16): IAM OIDC provider + role
`github-actions-ai-reviewer`, GitHub App, Langfuse keys, `terraform apply`, three GitHub secrets, push to trigger the
pipelines, `kubectl apply` the manifests, Helm for the AWS Load Balancer Controller, Prometheus and Grafana.
It costs about USD 180 per month while running: run `terraform destroy` when you are done.

Never commit `.env`, `infra/k8s/secret.yaml` with real values, `*.pem` or `*.tfstate`.
