# Study Buddy AI (React + Node + TypeScript) · Project 13 of the LLMOps & AIOps Bootcamp guide

The course's Streamlit quiz app rebuilt in TypeScript: a Hono API on Node (`server/`) with the same prompts, model,
temperature, retries and structure checks as the Python code (LangChain.js + zod), and a React page built with Vite
(`web/`). Scoring and CSV export are in `shared/quiz.ts`. One Node process serves page and API on port 8501, so the
course's `manifests/`, `argocd/application.yaml` and `Jenkinsfile` work unchanged.

## Run it

```sh
npm install
cp .env.example .env          # Groq key, or LLM_PROVIDER=claude + ANTHROPIC_API_KEY
npm run test:fake             # no key needed (7 cases incl. the HTTP API)
npm run api                   # terminal 1: API on http://localhost:8501   (npm run api:fake = no key)
npm run web                   # terminal 2: page on http://localhost:5173
npm run typecheck && npm run build && npm start   # what the container runs
```

VS Code: Ctrl+Shift+B starts API + page; F5 "Debug the API with the fake model" (breakpoint in
`server/questionGenerator.ts`, `retryAndParse`), "Open the page in Chrome" for `App.tsx`. Same files in `../vscode/p13-ts`.

## Ship it

Same as the Python project and guide page 54: Docker Hub user in `manifests/deployment.yaml` and `Jenkinsfile`,
GitHub repository in `argocd/application.yaml`, then the VM, Jenkins, Argo CD, the `groq-api-secret` Secret and the webhook.
Never commit `.env`.
