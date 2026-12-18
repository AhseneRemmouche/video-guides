# YT SEO Insights (Project 5, Python + uv)

Streamlit app: paste a YouTube link, get tags, audience, timestamps and flaws written by an LLM.
Based on the course repository data-guru0/EVOLVUE-YT-SEO-INSIGHTS-GEN (commit 60d1a2f) with fixes.

    uv sync
    uv run python tests/run_checks.py            # offline, no key
    cp .env.example .env                         # fill in one key
    uv run streamlit run app.py                  # OpenAI
    uv run streamlit run app_claude.py           # Claude or Gemini
    docker build -t yt-seo:local .
    docker run --rm -p 8501:8501 yt-seo:local

Before you deploy, replace the placeholders in `Jenkinsfile` (four values), `manifests/deployment.yaml` (image)
and `argocd/application.yaml` (repoURL). The full walk-through is page 19 of the guide.
