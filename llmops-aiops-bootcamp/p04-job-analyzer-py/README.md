# Project 4 · Intelligent job analyzer (Python + uv)

The course's Streamlit app (LLMOps and AIOps Bootcamp, Section 5): upload a resume and a job description,
an LLM extracts the job's technical skills, scores each one 0-10 against the resume, and the page shows a
score out of 100, shortlisted or rejected (cutoff 75), strengths and areas to improve. The same folder holds
the Dockerfile and the Kubernetes manifests for the app and the ELK stack (Filebeat, Logstash, Elasticsearch, Kibana).

The course files (from github.com/data-guru0/EVOLVUE-AI-POWERED-JOB-ANALYZER, commit e0c37e0) are unchanged:
`app.py`, `src/`, `setup.py`, `requirements.txt`, `Dockerfile`, `k8s-deployment.yaml`, `filebeat.yaml`,
`logstash.yaml`, `elasticsearch.yaml`, `kibana.yaml`. The guide added: `.gitignore` lines for `.venv/` and `.env`,
`.dockerignore`, the Claude + Gemini twin (`app_claude.py`, `src/core/agents_claude.py`, `src/ui/ui_claude.py`,
`requirements-claude.txt`, `Dockerfile.claude`), `extras/logger.py`, `samples/`, `tests/`, `tools/`, `.vscode/`,
`deploy/` (the VM commands of lectures 47-50 as scripts, plus a clean-up script).

## Run it (Windows, macOS, Linux)
```sh
uv venv --python 3.11          # creates .venv
uv pip install -e .            # the course's "pip install -e ." (reads setup.py + requirements.txt)
uv run streamlit run app.py    # opens http://localhost:8501 ; paste an OpenAI key in the sidebar
```
No OpenAI account? Use Claude or Gemini:
```sh
uv pip install -r requirements-claude.txt
copy .env.example .env         # macOS/Linux: cp .env.example .env ; then put your own key(s) in .env
uv run --env-file .env streamlit run app_claude.py
```
Try it without any key or cost (fake model):
```sh
uv run python tools/make_sample_pdfs.py   # samples/*.pdf (already included)
uv run python tests/run_with_fake_llm.py
uv run python tests/run_ui_apptest.py
uv run --with pyyaml python tools/check_manifests.py
```
In VS Code: open the folder, select `.venv` as interpreter, press F5 ("Debug the app").

## Deploy (as in the course: Minikube on a GCP VM)
```sh
eval $(minikube docker-env)
docker build -t streamlit-app:latest .
kubectl apply -f k8s-deployment.yaml
kubectl port-forward svc/streamlit-service 8501:80 --address 0.0.0.0
kubectl create namespace logging
kubectl apply -f filebeat.yaml && kubectl apply -f logstash.yaml
kubectl apply -f elasticsearch.yaml && kubectl apply -f kibana.yaml
kubectl port-forward -n logging svc/kibana 5601:5601 --address 0.0.0.0
```
Kibana: Stack Management > Index Patterns > `filebeat-*` with `@timestamp`, then Discover. Stop or delete the
VM when you are done: it is billed while it runs. See RUN-NOTES.md for what was verified.
