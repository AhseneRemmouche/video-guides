# RUN-NOTES · what was verified (2026-12-15, Windows 11, Docker 29.5)

Source: resource zip "143 - The Challenge We re Solving.zip" = GitHub `data-guru0/AI-Security-Project` at commit
`6739f7f` (2026-07-01). No secrets in it (the secret file holds `REPLACE_ME` placeholders).

## Changes from the course files
| File | Change | Why |
|---|---|---|
| `app/agents.py` line 45, `app/eval.py` line 45 | read the first block whose `type` is `text` instead of `content[0]["text"]` | a thinking model behind the gateway (we saw it with the Gemini fallback) returns a `thought` block first, so `content[0]["text"]` is `None` |
| `tensorzero/tensorzero.toml` | the two `weight = 1.0` lines removed | TensorZero 2026.6.0 warns that `weight` is deprecated and will be removed; with one variant per function it does nothing |
| `tensorzero/Dockerfile` | `tensorzero/gateway:2026.6.0` instead of `:latest` | the next release may drop `weight`; a pinned tag keeps the build reproducible |
| new: `tensorzero-claude/`, `local/`, `pyproject.toml`, `.env.example`, `.dockerignore` | | local runs and the Claude + Gemini variant |

## Commands and results
- `uv sync --python 3.12`: the exact pins of `requirements.txt` install (fastapi 0.138.1, langgraph 1.2.6,
  langsmith 0.9.3, redis 8.0.1, sentence-transformers 5.6.0, numpy 2.5.0, boto3 1.43.36, asyncpg 0.31.0,
  reportlab 4.2.0; torch 2.15.0 CPU).
- `local/smoke_test.py` against `local/run_local.py` + `local/fake_llm.py`, Redis 7 + pgvector/pg15 in Docker:
  13/13 pass (`local/smoke_test_output.txt`). The same 13/13 pass with a REAL TensorZero 2026.6.0 container in
  between (course config, OpenAI provider pointed at a dead port so every call falls back to the second provider,
  which pointed at the fake server): `local/smoke_test_gateway_output.txt`.
- `local/checks.py` (`local/checks_output.txt`): retry waits 1 s and 2 s only; Stubber validates the
  `get_secret_value` and `apply_guardrail` calls; cosine similarities of the Lecture 162 wordings; `hash()` keys
  differ per process; XACK leaves the entry in the stream; the critic loop stops after 2 passes and returns the
  unverified report; judge score parsing; `<=>` is cosine distance; the ivfflat index cannot serve the course queries.
- PyRIT dashboard (`pyrit_dashboard/main.py`, pyrit 0.14.0, Python 3.11) against the local app:
  `local/pyrit_run_output.txt` (12 results; 2 of the "BLOCKED" rows are HTTP 429 from the rate limiter).
- TensorZero: course config loads on 2026.6.0 (deprecation warning for `weight`); the Claude + Gemini config loads,
  needs `ANTHROPIC_API_KEY` + `GOOGLE_AI_STUDIO_API_KEY` (the gateway refuses to start without them); one real call
  each through Claude (`claude-haiku-5-5`) and Gemini (`gemini-3.5-flash-lite`, returned a `thought` block first).
- One real research job through the Claude gateway (TypeScript port, same prompts): 75.7 s, the critic rejected the
  first draft once, 862 words, judge scores relevance 0.9, completeness 0.2, hallucination_risk 0.2, quality 0.5.
- Terraform 1.14 (Docker), `init -backend=false` + `validate`: valid with AWS provider 5.100.0 and random 3.9.1.
  `fmt -check` only reports alignment.
- `deploy.yml` parses as YAML (11 steps); its inline task-definition script was run on a sample JSON.

## Not verified
`terraform apply`, Bedrock Guardrails in AWS, ECS/ALB/RDS/ElastiCache, GitHub Actions runs, LangSmith uploads
(no key here), OpenAI and Groq calls (no keys), the Docker image builds of the app and PyRIT images.
