# Multi AI Agent (Python + uv) · Project 15 of the LLMOps & AIOps Bootcamp guide

A LangGraph ReAct agent behind a FastAPI backend (`POST /chat` on 127.0.0.1:9999) and a Streamlit page (port 8501):
you write a role (system prompt), pick a model, allow or forbid web search (Tavily) and ask a question. Delivered
with Jenkins, SonarQube, AWS ECR and ECS Fargate, as in Section 16 of the course (guide pages 58-61).

Course code (repo data-guru0/MULTI-AI-AGENT-PROJECTS, commit 05b7f9b, same as the lecture zip) with these changes:
- `pyproject.toml` + `uv.lock` instead of `requirements.txt` + `setup.py`;
- `langchain.agents.create_agent(..., system_prompt=)` instead of `create_react_agent(..., state_modifier=)`
  (LangGraph 1.x raises a TypeError on the old call), `langchain_tavily.TavilySearch` instead of the community tool;
- models `openai/gpt-oss-120b`, `openai/gpt-oss-20b` (Groq retired the course's Llama models) and `claude-haiku-5-5`
  (any `claude-*` name goes to ChatAnthropic);
- logs also go to stdout (CloudWatch), the page has a request timeout, `main.py` catches real errors;
- Dockerfile on Python 3.12 with uv and a `.dockerignore`; a Jenkins image that builds again (Python + AWS CLI inside);
- Jenkinsfile: `sonar.token`, single-quoted shell blocks, ECS names as variables, wait for a stable service;
- extensions: `sonar-project.properties`, `deploy/task-definition.json` (keys from SSM Parameter Store) and tests.

## Run it

```sh
uv sync                                   # Python 3.12 + locked packages into .venv
cp .env.example .env                      # then put your own keys in .env (Groq + Tavily, Anthropic for Claude)
uv run pytest -q                          # 14 tests, no key, no network
uv run python app/main.py                 # http://localhost:8501 (backend on 127.0.0.1:9999)
uv run --env-file .env python tools/run_claude_real.py   # one real Claude call
```

VS Code: open the folder, select `.venv` as interpreter (Windows `.\.venv\Scripts\python.exe`, macOS/Linux
`./.venv/bin/python`), F5 "Backend + Frontend" or "Tests: agent with fake model" (breakpoint in
`app/core/ai_agent.py` at `agent.invoke(state)`), Ctrl+Shift+B runs the app. The same four files are in `../vscode/p15-py`.

## Docker

```sh
docker build -t multi-ai-agent:local .
docker run --rm -p 8501:8501 --env-file .env multi-ai-agent:local
```

## Ship it (as in the course)

1. Push to your GitHub repository; put its URL in `Jenkinsfile` line 19.
2. In WSL: build and run Jenkins from `custom_jenkins/Dockerfile` (docker.sock mounted), run SonarQube, put both on
   one Docker network (`dind-network`).
3. Jenkins: plugins SonarQube Scanner, Sonar Quality Gates, AWS Credentials, AWS SDK :: All; credentials
   `github-token`, `sonarqube-token`, `aws-token`; SonarQube server and scanner named `Sonarqube`; project key `LLMOPS`.
4. AWS: ECR repository `my-repo`, ECS cluster `multi-ai-agent-cluster`, task definition (`deploy/task-definition.json`
   or the console), service with a public IP, inbound TCP 8501; copy the service name into `Jenkinsfile` line 11.
5. Build Now, then open `http://<task-public-ip>:8501`. Clean up the same day (guide page 60, lecture 256).

Never commit `.env`. `.gitignore` and `.dockerignore` keep it out of Git and the image.
