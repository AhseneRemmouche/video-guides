# AI governance platform (Python + uv) · Project 7 of the LLMOps & AIOps Bootcamp guide

A small customer-support assistant (one orchestrator, three specialist agents) wrapped in governance layers: Keycloak
login, SPIFFE/SPIRE agent identity, OPA policies, OpenMetadata PII tags, an MLflow model registry with a promotion
gate, Guardrails AI, the Agent Governance Toolkit, Langfuse traces, a kill switch, a hash-chained audit log and a
compliance report. 15 containers, one Streamlit dashboard. Guide pages 24-28.

Based on the course repository data-guru0/AI-GOVERNANCE-PROJECT, commit 87a08af, with these changes:

- **Models.** Groq switched `llama-3.1-8b-instant` off on 16 August 2026, and OpenAI retires `gpt-4o-mini` on
  14 January 2027. The model card now names `openai/gpt-oss-20b` (Groq) and `gpt-6-luna` (OpenAI).
- **Judge.** `promote_model.py` scores answers through `agent/llm_client.py`, so any provider can judge.
- **No passwords in files.** `scripts/make_env.py` writes random ones into `.env`; Compose stops if one is missing.
- **Ports** listen on 127.0.0.1 only.
- **Keycloak** mounts the folder, not the single file (a single-file mount failed for non-root users on our Docker Desktop).
- **OPA 1.23.2** with policies converted to Rego v1; the policy tests sit in their own folder.
- **Dashboard** without emoji, and with a command instead of a button that could not work in that container.
- Guardrails AI usage traces are off (`OTEL_SDK_DISABLED`).
- Added: `pyproject.toml`, `.vscode/`, `tests/run_offline.py`.

## Test it without Docker or keys

Put the OPA program in `tools/` (`tools/opa.exe` on Windows, `tools/opa` elsewhere; see openpolicyagent.org), then:

```sh
uv sync
./tools/opa test policy -v
uv run python tests/run_offline.py
```

## Run the whole platform

Needs Docker Desktop with about 16 GB of memory, and free ports 3000, 5000, 5432, 8000, 8080, 8081, 8181, 8501, 8585.

```sh
uv run python scripts/make_env.py        # creates .env, prints names only
# fill in OPENAI_API_KEY, GROQ_API_KEY and OPENMETADATA_ADMIN_PASSWORD in .env
docker compose up -d --build
docker compose logs -f agent             # wait for "Application startup complete"
```

Dashboard: http://localhost:8501. Demo scripts: `docker compose run --rm agent python demos/scenario_a_approved.py` (a-f).
Report: `docker compose run --rm agent python compliance/generate_report.py`.
Stop: `docker compose stop`. Remove everything, data included: `docker compose down -v`.

## Claude instead of OpenAI

Copy the files in `claude/` over the project (`claude/agent/*` to `agent/`, `claude/model-governance/*` to
`model-governance/`), set `ANTHROPIC_API_KEY`, then `docker compose up -d --build`. Offline test of that version:
`uv run python tests/run_offline.py anthropic`. No Groq key? Set `evaluate_for_production: false` for the Groq entry in
`model_card.yaml`; otherwise the gate stops with an error and no model reaches Production.

A learning project: SPIRE's bootstrap, the seven-phrase injection check and dev-mode Keycloak are not production settings.
