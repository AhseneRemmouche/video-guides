# RUN-NOTES · what was verified, and how (2026-12-16)

Python 3.12 via uv 0.11. Locked versions (uv.lock): langchain 1.7.0, langchain-core 1.9.5, langgraph 1.3.3,
langchain-groq 1.2.1, langchain-anthropic 1.9.1, langchain-tavily 0.2.18, fastapi 0.168.1, uvicorn 0.57.0,
streamlit 1.68.0, pydantic 2.14.4, boto3 1.45.1 (dev).

| Check | Command | Result |
|---|---|---|
| Agent, backend, page, deploy files | `uv run pytest -v` | 14 passed (`tests/output/pytest_output.txt`): fake tool-calling model + fake `tavily_search` tool (system prompt first, model -> tool -> model), TestClient 200/400/422/500, AppTest payload + empty query, Stubber-validated task definition, Jenkinsfile stages/credential IDs, Sonar key, `.env` ignored |
| Servers | uvicorn and `streamlit --server.headless true` on spare ports | `/_stcore/health` ok, page 200, `/chat` unknown model -> 400 `Invalid model name`, `/docs` 200 |
| Claude, real API | `uv run --env-file <.env> python tools/run_claude_real.py` (key read at run time, never printed) | claude-haiku-5-5 answered in two sentences |
| Course code, repo pins (Python 3.10, langgraph 0.1.19, fastapi 0.111.1) | fake model + fake search | works; 500 detail leaks the file path; pydantic 2.7 warns about `model_name` (`tests/output/video_code_output.txt`) |
| Course code, today's packages | same | `TypeError: create_react_agent() got unexpected keyword arguments: {'state_modifier'}` |
| Docker image | `docker build` + `docker run` on spare ports | 905 MB; health ok; backend answers inside the container; no `.env` in the image |
| Jenkins image | `docker build custom_jenkins` | today's builds (Debian 13, Docker CLI 29.10, AWS CLI 2.44, Python 3.13); the course's fails: `Unable to locate package software-properties-common` (`tests/output/jenkins_video_build.txt`) |
| Jenkinsfiles | declarative linter of Jenkins 2.580.3 in Docker | lecture-250/252 first push: `No variables specified for environment`; all later versions and this one: validated (`tests/output/jenkinsfile_lint.txt`) |

Not verified: real Groq and Tavily calls (no keys used), a Jenkins pipeline run against GitHub, a SonarQube scan,
and anything on AWS (no cloud resources were created).
