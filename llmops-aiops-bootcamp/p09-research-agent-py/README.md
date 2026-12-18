# Project 9 · Secure research agent (Python + uv)

The course's research platform (Section 10 of the LLMOps & AIOps Bootcamp): FastAPI + a LangGraph pipeline of four
agents, a semantic cache and session memory in Redis, long-term memory in Postgres + pgvector, Bedrock Guardrails,
the TensorZero LLM gateway, LangSmith evaluation, a PyRIT red-team dashboard, Terraform for AWS and a GitHub
Actions deploy. The `app/` files are the course files (repo `data-guru0/AI-Security-Project`, commit `6739f7f`)
with one line changed in `app/agents.py` and `app/eval.py` (see RUN-NOTES.md). `local/` is new: it runs the whole
app on your computer without AWS.

## Run it locally (free: fake LLM, real Redis + Postgres in Docker)

```sh
uv sync                                              # Python 3.12 + the course's pinned packages (torch CPU build)
cp .env.example .env                                 # local values only
docker compose -f local/docker-compose.yml up -d     # Redis on 18379, Postgres + pgvector on 18432
uv run python local/fake_llm.py                      # terminal 1: fake TensorZero on 18300
uv run python local/run_local.py                     # terminal 2: the app on http://127.0.0.1:18800/
uv run python local/smoke_test.py                    # terminal 3: 13 end-to-end checks
uv run python local/checks.py                        # experiments behind the guide's "Video vs code" notes
```

Open http://127.0.0.1:18800/ (use 127.0.0.1, not localhost: the page calls `http://localhost:8000` when the host
name is `localhost`).

## Real models with Claude + Gemini (no OpenAI key needed)

Put `ANTHROPIC_API_KEY` and `GOOGLE_AI_STUDIO_API_KEY` in `.env`, then:

```sh
docker compose -f local/docker-compose.yml --profile gateway up -d tensorzero   # gateway on 18330
# in .env: TENSORZERO_URL=http://localhost:18330, then restart local/run_local.py
```

`tensorzero-claude/tensorzero.toml` routes to `claude-haiku-5-5` first and falls back to `gemini-3.5-flash-lite`.

## Deploy to AWS (as in the course, costs money)

1. `aws configure` (region `us-east-1`), then `bootstrap.sh` / `bootstrap.bat` once (state bucket + lock table).
2. `cd terraform && terraform init && terraform apply -var="app_image=placeholder" -var="pyrit_image=placeholder"`
3. AWS console > Secrets Manager > `research-agent/config`: replace the `REPLACE_ME` keys (and set `API_KEY`).
4. GitHub repo secrets `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY`, then push to `main`: the workflow builds the
   three images, pushes them to ECR and deploys to ECS. App: `http://<alb_dns>/`, red team: `http://<alb_dns>:8001/`.
5. Tear down: `terraform destroy -var="app_image=placeholder" -var="pyrit_image=placeholder"`, then
   `aws secretsmanager delete-secret --secret-id research-agent/config --force-delete-without-recovery`, the RDS
   final snapshot, the state bucket and lock table, and the CI access key.

Claude + Gemini on AWS: build the gateway from `tensorzero-claude/` instead of `tensorzero/` (in `deploy.yml`,
`-f tensorzero-claude/Dockerfile`) and in `terraform/main.tf` rename the two keys in the secret and in the
`tensorzero` container's `secrets` list to `ANTHROPIC_API_KEY` and `GOOGLE_AI_STUDIO_API_KEY`.
