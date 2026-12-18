# YT SEO Insights (Project 5, Node + TypeScript)

The same app as p05-yt-seo-py: a Node server with a plain HTML page, on the same port (8501).

    npm ci
    npm run typecheck
    npm run check                 # offline, no key
    cp .env.example .env          # fill in one key
    npm run dev                   # http://localhost:8501
    docker build -t yt-seo-ts:local .
    docker run --rm -p 8501:8501 yt-seo-ts:local

Before you deploy, replace the placeholders in `Jenkinsfile` (four values), `manifests/deployment.yaml` (image)
and `argocd/application.yaml` (repoURL). The full walk-through is page 19 of the guide.
