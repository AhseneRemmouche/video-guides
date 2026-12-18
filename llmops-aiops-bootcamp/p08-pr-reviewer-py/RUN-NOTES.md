# RUN-NOTES · what was verified, how, and what was not (2026-12-15)

Machine: Windows 11, uv 0.11.7, Python 3.11.14 (the Dockerfiles use python:3.11-slim), Docker Desktop 29.5.3.
Packages resolved by uv today (requirements are unpinned in the course): fastapi 0.168.1, langgraph 1.3.3,
langfuse 5.3.0, openai 3.70.0, anthropic 2.21.0, sqlalchemy 2.1.10, alembic 1.20.1, celery 5.7.0,
pydantic-settings 2.16.4, httpx 0.29.0, asyncpg 0.32.0, PyJWT 2.15.1, prometheus-fastapi-instrumentator 8.1.1.

## Verified

| What | How | Result |
|---|---|---|
| All five services import and expose `/health`, `/metrics` | TestClient | ok (deprecation warnings only: `declarative_base`, class-based `Config`, `langgraph.constants.Send`) |
| Alembic migration | `alembic upgrade head` / `downgrade base` against postgres:15-alpine; `--sql` offline output in `tests/alembic_offline.sql` | 3 tables + `alembic_version`; unique (repo_full_name, pattern_text) |
| Gateway HMAC | tests/test_gateway.py | valid signature forwarded byte-for-byte; bad/missing signature 401; GitHub headers are not forwarded; with no secret set, an empty-key signature is accepted |
| Webhook | tests/test_webhook.py | opened -> row + `analyze_pr` on queue `webhook`; same SHA -> `already_processing`; new SHA -> new row; closed+merged -> `trigger_learning` on `learning` |
| BUG: merge after 2+ pushes | tests/test_webhook.py | `MultipleResultsFound` -> HTTP 500 (fix in `fixes/services/webhook/main.py`) |
| Orchestrator | tests/test_orchestrator.py, fake LLM + respx GitHub | RS256 JWT (iss = app id, exp - iat = 660 s), `.diff` media type, top-10 patterns of this repo only in the style prompt, 4 parallel agent calls, findings saved, reviewer called |
| BUG: duplicated findings | same | `merge_node` result is appended (operator.add): 4 findings become 8, posted and stored twice (fix in `fixes/`) |
| Reviewer | tests/test_reviewer.py | one review with summary + inline comments (`side: RIGHT`), PR row -> `reviewed`; on 422 the retry posts the summary only; empty findings still request a token |
| Learner | tests/test_learner.py | upsert: frequency 1 -> 2; info findings ignored; patterns are per repository |
| BUG: learner worker has no task | tests/test_celery_routing.py + `tests/celery_learning_demo.py` with real Redis | `Received unregistered task of type 'trigger_learning'` (output in `tests/celery_learning_demo_output.txt`); fixed worker runs the task |
| Claude variant | tests (FakeAnthropic) + one real run, `tests/real_claude_review_output.txt` | 15 findings from 4 agents with claude-haiku-5-5 |
| RAGAS job (course pins) | uv env with ragas 0.1.21 + langchain-openai 0.1.25 + latest datasets | ImportError: pyarrow needs NumPy 2 (langchain 0.2 pins NumPy 1.26). Fixed by pinning `datasets==4.0.0` `pyarrow==19.0.1` (`today/scripts/Dockerfile`) |
| RAGAS job behaviour | course script, no working OpenAI key | every judge call fails, scores `nan`, exit code 0 (the 0.7 check never fires) |
| RAGAS Claude variant | real run, 3 findings | faithfulness 0.0, answer_relevancy 0.30, exit code 1 (contexts are only file names) |
| Local chain | TS gateway -> Python webhook -> Redis, `tests/local_chain_output.txt` | row stored, `analyze_pr` message on the `webhook` list |
| Kubernetes YAML | kubeconform (Kubernetes 1.32 schemas, strict) | 19 resources in 13 files valid |
| Workflows | actionlint 1.7.12 | no errors; 21 shellcheck SC2086 notes (unquoted variables) |
| Terraform | `terraform init -backend=false` + `validate` (Terraform 1.17.3 in Docker; aws provider 5.100.0, eks module 20.37.2, vpc 5.21.0) | valid; `terraform fmt` would only realign `=` signs |
| Prometheus config | `promtool check config` | valid |

## Not verified (needs a paid cloud account or real credentials)

`terraform apply`/`destroy`, EKS, RDS, ElastiCache, ECR pushes, the GitHub Actions runs, the AWS Load Balancer
Controller, Helm installs of Prometheus/Grafana, the real GitHub App (JWT exchange, posting reviews), Langfuse
traces, and any OpenAI call.
