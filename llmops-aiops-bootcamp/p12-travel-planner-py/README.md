# Project 12 · AI travel itinerary planner with Filebeat and the ELK stack (Python + uv)

Companion project for the LLMOps & AIOps Bootcamp guide, Project 12 (Udemy section 13, lectures 196-211).
The full walkthrough is the guide page `50-p12-build.html`; pages 47-49 explain every lecture.

Code source: the presenter's repository `data-guru0/AI-TRAVEL-ITINEARY-PLANNER` (commits 34e6d28 and a89bce7).
`app.py`, `src/core/planner.py`, `src/utils/custom_exception.py` and the five YAML files are the course's, unchanged
(only the emoji in the subheader was left out). Changed for today:

| File | Change | Why |
|---|---|---|
| `pyproject.toml` | replaces `requirements.txt` + `setup.py` | uv, locked versions, editable install |
| `src/config/config.py` | `GROQ_MODEL` (default `openai/gpt-oss-120b`), `LLM_PROVIDER` | Groq retired `llama-3.3-70b-versatile` on 2026-08-16 |
| `src/chains/itinerary_chain.py` | `make_llm()`: ChatGroq, or ChatAnthropic when `LLM_PROVIDER=claude` | optional Claude provider, one switch |
| `src/utils/logger.py` | adds a StreamHandler to stdout | Filebeat only collects container stdout, so the app's lines reach Kibana |
| `Dockerfile`, `.dockerignore` | python:3.12-slim; `.env`, `.venv`, `logs` kept out of the image | the key never goes into an image |

## Run locally (Windows, macOS, Linux)

Needs [uv](https://docs.astral.sh/uv/) (it downloads Python 3.12 itself).

```sh
uv sync                                    # .venv + packages from uv.lock + the project (editable)
copy .env.example .env                     # macOS/Linux: cp .env.example .env ; then put your key in .env
uv run python tests/run_with_fake_llm.py   # whole planner with a fake model: no key, no cost
uv run pytest -q                           # 6 tests (fake model, AppTest for the page)
uv run python tools/check_manifests.py     # the five YAML files, cross-checked without a cluster
uv run streamlit run app.py                # http://localhost:8501 (needs GROQ_API_KEY)
```

Claude instead of Groq: set `LLM_PROVIDER=claude` and `ANTHROPIC_API_KEY` in `.env`.

Open the folder in VS Code: `.vscode` has the recommended extensions, tasks (Ctrl+Shift+B runs the app,
the default test task runs pytest) and debug configurations (F5): the app, the app with Claude, the planner with a fake
model, and Chrome on localhost:8501. Select the interpreter `.\.venv\Scripts\python.exe` (Windows) or
`./.venv/bin/python` (macOS/Linux).

## Docker

```sh
docker build -t p12-travel-planner-py:test .
docker run --rm -p 8501:8501 --env-file .env p12-travel-planner-py:test
```

## Deploy as the course does (GCP VM + Minikube + ELK)

The scripts in `deploy/` are the commands of lectures 207-211, in order, to type on the VM:
`1-vm-docker.sh`, `2-vm-minikube-kubectl.sh`, `3-git-link.sh`, `firewall-gcloud.sh` (narrower than the video's rule),
`4-deploy-app.sh` (create the Secret `llmops-secrets` BEFORE `kubectl apply`), `5-deploy-elk.sh`, `6-cleanup.sh`.
A VM costs money: delete it when you are done.
