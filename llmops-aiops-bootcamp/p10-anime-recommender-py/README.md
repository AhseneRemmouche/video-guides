# Project 10 · AI Anime Recommender (Python + uv)

A RAG recommender: 269 anime from `data/anime_with_synopsis.csv` are embedded locally with
`all-MiniLM-L6-v2` into ChromaDB; for each question the 4 closest rows go into the course's prompt and
Llama 3.1 8B on Groq writes three recommendations; Streamlit is the page. Deployed in the course to Minikube on
a GCP VM and monitored with Grafana Cloud.

Source: the presenter's repo `data-guru0/ANIME-RECOMMENDER-SYSTEM-LLMOPS` (commit bad8648, 2025-06-15; pinned
requirements from commit 3ec7be1). Companion guide: pages 39-42 of the LLMOps & AIOps Bootcamp guide
("Project 10 · Project Build" is page 42).

## Folders

| Folder / file | What it is |
|---|---|
| `app/ config/ pipeline/ src/ utils/` | the "Runs today" code (only `src/vector_store.py`, `src/recommender.py`, `src/prompt_template.py` differ from the course) |
| `pyproject.toml`, `uv.lock`, `.python-version` | packages for uv (replaces `requirements.txt` + `setup.py`); CPU-only torch on Linux |
| `tests/` | pytest suite with a fake LLM (no key, no network); `tests/outputs/` holds real outputs |
| `Dockerfile`, `.dockerignore` | Runs today image: uv, CPU torch, vector store built at image build time |
| `llmops-k8s.yaml` | the course's Deployment + Service, unchanged |
| `commands/` | the VM, Minikube, Grafana and cleanup commands from the guide (placeholders only) |
| `course-video/` | the course's code as in the video (repo bad8648, without the committed `chroma_db/`), plus `run_video_fake.py` |
| `.vscode/` | extensions, settings, tasks, launch (also in `../vscode/p10-py/`) |

## Run locally

```sh
uv sync
cp .env.example .env        # put your Groq key in .env (only needed for real answers)
uv run python pipeline/build_pipeline.py
uv run streamlit run app/app.py          # http://localhost:8501
uv run pytest -v                         # 5 tests, fake LLM, no key needed
```

In VS Code: select `.venv\Scripts\python.exe` (Windows) or `.venv/bin/python` (macOS/Linux) as the interpreter,
then use Run and Debug (build pipeline, Streamlit app, tests with the fake LLM).

## Docker and Kubernetes

```sh
docker build -t llmops-app:latest .
docker run --rm -p 8501:8501 --env-file .env llmops-app:latest
```

On the VM (course lectures 174-178): see `commands/` and guide page 41/42. Never commit `.env` or Grafana's `values.yaml`.
