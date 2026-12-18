# What was run (Windows 11, uv 0.11.7, Python 3.12, December 2026)

- `uv run python tests/run_checks.py`: 26/26 checks passed (fakes for YouTube, OpenAI, Claude, Gemini; Streamlit AppTest).
- `uv run --env-file <env> python tests/run_claude_real.py`: one real Claude and one real Gemini call, 35 tags each.
- One live metadata fetch from a YouTube watch page: title, duration, views and author came back.
- `docker build` + `docker run`: `/_stcore/health` answered `ok` for app.py and for `APP_FILE=app_claude.py`; image 868 MB.
- `kubernetes-validate --strict -k 1.34`: both manifests pass. `npm-groovy-lint`: the Jenkinsfile parses, 0 errors.
- The image-tag `sed` command was run on its own in Git Bash.

Not run: real OpenAI calls, Jenkins, Docker Hub push, Argo CD, GCP, the webhook.
