# RUN-NOTES · what was verified, and how (2026-12-15/16)

Python 3.12.x via uv. Locked versions (uv.lock): langchain-core 1.9.5, langchain-groq 1.2.1, langchain-anthropic 1.9.1,
anthropic 2.21.0, groq 1.7.0, streamlit 1.68.0, pandas 3.1.2, pydantic 2.14.4, python-dotenv 1.2.4.

| Check | Command | Result |
|---|---|---|
| Generator with a fake model (6 cases) | `uv run python tests/run_with_fake_llm.py` | all as expected: valid MCQ, valid fill-in, retry recovers, 3 bad replies -> CustomException, 3 options rejected, dict question unwrapped (`tests/output/today_fake_output.txt`, log sample in `sample_log.txt`) |
| Page driven by AppTest, fake model | `uv run python tests/run_ui_apptest.py` | right answers picked -> stored ['Paris', 'Pacific'], Score : 100.0 (`today_ui_output.txt`) |
| Same test on the course code (Python 3.10, repo pins langchain 0.2.16, streamlit 1.37.1) | same script | stored ['London','Atlantic','Paris','Atlantic','Paris','Pacific'], Score : 0.0: the scoring bug (`video_ui_output.txt`) |
| Course f-strings on 3.10 vs 3.12 | `py_compile` | 3.10: SyntaxError f-string: unmatched '[' (application.py line 88, helpers.py line 51); 3.12: OK (`fstring_check.txt`) |
| Headless server | `streamlit run application.py --server.headless true` on a spare port | `/_stcore/health` -> ok |
| Claude, real API | `uv run --env-file .env python tests/run_claude_real.py` (key read at run time, never printed) | ChatAnthropic claude-haiku-5-5: valid MCQ + valid fill-in (`today_claude_output.txt`) |
| Docker image | `docker build` (with a dummy .env present) + `docker run` | 1.46 GB, Python 3.12.15, no .env inside, health ok (`docker_check.txt`) |
| YAML | `uv run python tools/check_manifests.py`; kubeconform -strict | all links OK; "Valid: 2, Invalid: 0" (`check_manifests_output.txt`) |
| Jenkinsfile `sed` line | Git Bash sed on deployment.yaml | image tag v1 -> v17 |

Not verified: real Groq calls (no Groq key used), the Jenkins pipeline run, Argo CD sync, the GCP VM and Minikube
deployment (no cloud resources were created). The Argo CD Application file was parsed and cross-checked only
(CRD, not schema-validated). The webhook self-trigger guard ("Polling ignores commits from certain users") is untested.
