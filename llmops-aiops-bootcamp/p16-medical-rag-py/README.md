# Project 16 · Medical RAG Chatbot (Python + uv)

A question-answering chatbot over PDF files: pages are loaded with pypdf, cut into 500-character chunks,
embedded locally with `sentence-transformers/all-MiniLM-L6-v2` and stored in a FAISS index; a LangChain
`RetrievalQA` chain (k=1, strict 2-3 line prompt) sends the closest chunk and the question to the model
(Groq by default, Claude, or the video's Mistral-7B on Hugging Face). Flask serves the chat page. In the course
the image is built by Jenkins, scanned with Trivy, pushed to Amazon ECR and run on AWS App Runner.

**Educational project, not medical advice.** Answers can be wrong or incomplete. Ask a qualified professional
about any real health question.

Source: the section's resource zip = the presenter's repo `data-guru0/RAG-MEDICAL-CHATBOT` at commit dfd16ef
(video version; HEAD 3dff2b4 uses Groq). The course's 10 MB medical encyclopedia is not included:
`data/sample_medical_notes.pdf` is a short original 3-page sample made by `scripts/make_sample_pdf.py`.
Companion guide: pages 62-65 of the LLMOps & AIOps Bootcamp guide ("Project 16 · Project Build" is page 65).

## Folders

| Folder / file | What it is |
|---|---|
| `app/` | the course's code; `pdf_loader.py` and `retriever.py` import from `langchain_text_splitters` / `langchain_classic`, `llm.py` has a provider switch, `application.py` + `templates/index.html` add escaping, a fixed secret key, a cached chain and a "not medical advice" notice |
| `pyproject.toml`, `uv.lock`, `.python-version` | packages for uv (replaces `requirements.txt` + `setup.py`); CPU-only PyTorch on Linux |
| `data/sample_medical_notes.pdf` | the sample PDF (any text PDF in `data/` is loaded) |
| `scripts/make_sample_pdf.py` | recreates the sample PDF |
| `scripts/run_offline.py` | runs the app with no key (stand-in LLM that quotes the best chunk), or `--llm groq/claude/huggingface` |
| `tests/` | 12 pytest tests, no key and no network once MiniLM is cached |
| `Dockerfile`, `.dockerignore` | uv-based CPU-only image that builds the FAISS index at build time |
| `Jenkinsfile`, `custom_jenkins/Dockerfile` | the course's pipeline with an optional Trivy CRITICAL gate and numbered tags; Jenkins image with Docker CLI, Trivy and AWS CLI |
| `commands/` | the course's terminal commands (Jenkins, socket fix, Trivy, cleanup, ECS Express Mode) |
| `course-video/` | the course's files as in the video (zip version) |
| `.vscode/` | extensions, settings, tasks, launch (also in `../vscode/p16-py/`) |

## Run locally

```sh
uv sync
uv run python -m app.components.data_loader     # builds vectorstore/db_faiss from data/
uv run python scripts/run_offline.py            # no key needed, http://127.0.0.1:5000
uv run pytest -q                                # 12 tests

cp .env.example .env                            # LLM_PROVIDER + the matching key, FLASK_SECRET_KEY
uv run --env-file .env python -m app.application
```

Use `python -m app.application`, not `python app/application.py` (no editable install here).
In VS Code: select `.venv\Scripts\python.exe` (Windows) or `.venv/bin/python` (macOS/Linux) as the interpreter,
then use Run and Debug ("Flask app offline (no key)" needs no key).

## Docker and Trivy

```sh
docker build -t rag-medical-chatbot:latest .
docker run --rm -p 5000:5000 -e LLM_PROVIDER=groq -e GROQ_API_KEY=your-groq-key rag-medical-chatbot:latest
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity HIGH,CRITICAL rag-medical-chatbot:latest
```

## Jenkins, ECR, App Runner

See page 65, steps 19-22. AWS App Runner no longer accepts new customers; for a new AWS account see
`commands/ecs-express.sh` (ECS Express Mode, not tested). See RUN-NOTES.md for what was verified.
