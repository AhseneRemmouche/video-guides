# Project 14 · Celebrity Detector and Q&A (Python + uv)

A Flask app: upload a photo, OpenCV's Haar cascade boxes the largest face, a Groq vision model names the
person (five-line answer), and a second form asks questions about them. Deployed in the course to Google
Kubernetes Engine by a CircleCI pipeline (image in Artifact Registry, Groq key in a Kubernetes Secret).

Source: the presenter's repo `data-guru0/CELEBRITY-DETECTOR-AND-Q-A` (commit 8cb13fc, 2025-07-01).
Companion guide: pages 55-57 of the LLMOps & AIOps Bootcamp guide ("Project 14 · Project Build" is page 57).

## Folders

| Folder / file | What it is |
|---|---|
| `app/`, `app.py`, `templates/`, `static/`, `setup.py` | the course's app, with three "runs today" changes (marked `# runs today`): `opencv-python<5` in `requirements.txt`, the Groq model `qwen/qwen3.8-27b` (from `GROQ_VISION_MODEL` / `GROQ_TEXT_MODEL`) with `reasoning_effort: "none"`, and `static_folder=` in `create_app()` |
| `app/utils/providers.py`, `*_claude.py` | guide: `LLM_PROVIDER=claude` or `gemini` uses Claude (claude-haiku-5-5) or Gemini (gemini-3.5-flash-lite) instead of Groq |
| `requirements-claude.txt`, `requirements-dev.txt` | optional SDKs; pytest + pyyaml |
| `tests/` | 16 pytest tests, fake Groq (no key, no network), cartoon face drawn by `make_face.py`; `tests/outputs/` holds real outputs |
| `tools/check_manifests.py` | offline checks of `kubernetes-deployment.yaml` and `.circleci/config.yml` |
| `Dockerfile`, `kubernetes-deployment.yaml`, `.circleci/config.yml` | the course's files (put your project ID in the YAML, line 17) |
| `.dockerignore` | guide: keeps `.env` and `gcp-key.json` out of the image |
| `commands/` | the setup, git, Google Cloud, Secret, base64 and clean-up commands (placeholders only) |
| `course-video/` | the repository's files exactly as in the video |
| `.vscode/` | extensions, settings, tasks, launch (also in `../vscode/p14-py/`) |

## Run locally

```sh
uv venv --python 3.12
uv pip install -e .
uv pip install -r requirements-dev.txt
cp .env.example .env              # put your Groq key in .env (only needed for real answers)
uv run python app.py              # http://localhost:5000
uv run python -m pytest -q        # 16 tests, no key needed
uv run python tools/check_manifests.py
```

In VS Code: select `.venv\Scripts\python.exe` (Windows) or `.venv/bin/python` (macOS/Linux) as the interpreter,
then Ctrl+Shift+B runs the app and F5 ("Full app: Flask + Chrome") debugs it.

## Docker and deployment

```sh
docker build -t llmops-app:latest .
docker run --rm -p 5000:5000 --env-file .env llmops-app:latest
```

The GKE / Artifact Registry / CircleCI steps are on page 57 and in `commands/`. Create the Kubernetes Secret
`llmops-secrets` before the first pipeline run, give the service account two roles (Artifact Registry Writer,
Kubernetes Engine Developer) instead of Owner, turn off Flask's `debug=True` for a public deployment, and delete
the cluster, the repository and the key when you are done.
