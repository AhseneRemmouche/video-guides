# Project 11 · Flipkart Product Recommender (Python + uv)

A RAG chatbot over 450 Flipkart reviews (9 headsets): reviews are embedded with `BAAI/bge-base-en-v1.5`
through the Hugging Face inference API and stored in Astra DB; a history-aware LangChain chain retrieves 3 reviews
per question and Llama 3.1 8B on Groq answers. Flask serves the chat page and a Prometheus `/metrics` page.
Deployed in the course to Minikube on a GCP VM, monitored with Prometheus and Grafana.

Source: the presenter's repo `data-guru0/FLIPKART-PRODUCT-RECOMMENDER-SYSTEM` (code commit e6e9ba3, HEAD 1d322c4).
Companion guide: pages 43-46 of the LLMOps & AIOps Bootcamp guide ("Project 11 · Project Build" is page 46).

## Folders

| Folder / file | What it is |
|---|---|
| `app.py`, `flipkart/`, `utils/`, `templates/`, `static/`, `data/` | the course's code; `rag_chain.py` imports from `langchain_classic` (3 lines), `app.py` adds the homework counter `predictions_total`, `data_ingestion.py` keeps the `__main__` block |
| `pyproject.toml`, `uv.lock`, `.python-version` | packages for uv (replaces `requirements.txt` + `setup.py`) |
| `scripts/run_offline.py` | runs the app with no account: in-memory store, local MiniLM embeddings, stand-in LLM (or `--llm groq` / `--llm claude`) |
| `tests/` | 18 pytest tests with stand-ins for Groq, Hugging Face and Astra DB (no key, no network once MiniLM is cached) |
| `Dockerfile`, `.dockerignore` | uv-based image, same port and command as the course |
| `flask-deployment.yaml`, `prometheus/`, `grafana/` | the course's Kubernetes files, unchanged (put your VM IP in `prometheus/prometheus-configmap.yaml`) |
| `k8s-extra/` | ConfigMap variant that scrapes the app by its in-cluster DNS name (no port-forward needed) |
| `commands/` | the VM, deployment, monitoring and cleanup commands from the guide (placeholders only) |
| `course-video/` | the course's files as in the video (repo state, presenter IP replaced by a placeholder) |
| `.vscode/` | extensions, settings, tasks, launch (also in `../vscode/p11-py/`) |

## Run locally

```sh
uv sync --all-groups
uv run python scripts/run_offline.py            # no account needed, http://127.0.0.1:5000
uv run --all-groups pytest -q                   # 18 tests

cp .env.example .env                            # your Groq, Hugging Face and Astra DB values
uv run --env-file .env python -m flipkart.data_ingestion   # once: 450 reviews into Astra DB
uv run --env-file .env python app.py            # http://127.0.0.1:5000 and /metrics
```

In VS Code: select `.venv\Scripts\python.exe` (Windows) or `.venv/bin/python` (macOS/Linux) as the interpreter,
then use Run and Debug ("Flask app offline (no accounts)" needs no keys).

## Docker and Kubernetes

```sh
eval $(minikube docker-env)
docker build -t flask-app:latest .
kubectl create secret generic llmops-secrets --from-env-file=.env
kubectl apply -f flask-deployment.yaml
```

Then `commands/monitoring.sh` for Prometheus and Grafana. See RUN-NOTES.md for what was verified.
