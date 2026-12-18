# Study Buddy AI (Python + uv) · Project 13 of the LLMOps & AIOps Bootcamp guide

A Streamlit quiz generator: pick a topic, question type, difficulty and number of questions; a chat model
(Groq `llama-3.1-8b-instant` by default, or Claude `claude-haiku-5-5`) writes the questions as JSON, LangChain +
Pydantic check them, you answer, the app scores you and saves a CSV. Delivered with Jenkins, Docker Hub, Argo CD
and Minikube, exactly as in Section 14 of the course (guide pages 51-54).

Course code (repo data-guru0/STUDY-BUDDY-AI, commit 2811a5f) with four changes, each marked in the file:
- imports from `langchain_core` (LangChain 1.0 removed `langchain.prompts` and `langchain.output_parsers`);
- Pydantic 2 `@field_validator(mode="before")` instead of `@validator(pre=True)`;
- `self.user_answers=[]` at the start of `QuizManager.attempt_quiz` (fixes the scoring bug: Streamlit reruns the
  page on every click, so answers were appended again and the first default answers were scored);
- `src/llm/factory.py` + `claude_client.py`: `LLM_PROVIDER=claude` in `.env` switches to Claude.

## Run it

```sh
uv sync                                   # Python 3.12 + locked packages into .venv
cp .env.example .env                      # then put your Groq key in .env (or LLM_PROVIDER=claude + ANTHROPIC_API_KEY)
uv run python tests/run_with_fake_llm.py  # no key needed
uv run python tests/run_ui_apptest.py     # no key needed: drives the page, prints the score
uv run streamlit run application.py       # http://localhost:8501
```

VS Code: open the folder, select `.venv` as interpreter, F5 "Streamlit: application.py" (breakpoints work in
`src/`), Ctrl+Shift+B runs the app. The same four files are in `../vscode/p13-py`.

## Ship it (as in the course)

1. `uv export --no-dev --no-hashes --no-emit-project -o requirements.txt` after any dependency change.
2. Put your Docker Hub user in `manifests/deployment.yaml` and the `Jenkinsfile` (lines 4, 6, 7), your GitHub
   repository in `argocd/application.yaml`, and push.
3. On a GCP VM: Docker, Minikube, kubectl, Jenkins (credentials `github-token`, `dockerhub-token`, `kubeconfig`),
   Argo CD, `kubectl create secret generic groq-api-secret --from-literal=GROQ_API_KEY=... -n argocd`,
   `kubectl apply -f argocd/application.yaml`, Build Now, webhook. Full steps: guide page 54.

Never commit `.env`. `.dockerignore` keeps it out of the image.
