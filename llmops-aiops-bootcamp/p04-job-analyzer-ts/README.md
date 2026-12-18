# Project 4 · Intelligent job analyzer (React + Node + TypeScript port)

A TypeScript port of the course's Streamlit app (LLMOps and AIOps Bootcamp, Section 5). Same logic as
`src/core/agents.py`: read the resume and the job description (PDF or TXT), ask the model for the job's technical
skills, score each skill 0-10 against the resume (3 at a time), and return the score out of 100, shortlisted or
rejected (cutoff 75), strengths (7 or more) and areas to improve (5 or less).

- `server/` Hono API: `agent.ts` (the analyzer), `llm.ts` (OpenAI gpt-4.1-mini, as in the course),
  `llm_claude.ts` (Claude claude-haiku-5-5 or Gemini gemini-3.5-flash-lite), `fakeLlm.ts` (offline fake),
  `logger.ts` (logs/ file + stdout), `customError.ts`, `app.ts` (routes), `index.ts` / `index_claude.ts` (start).
- `web/` React page built by Vite: sidebar key field, two uploaders, the results.
- Kubernetes + ELK files are the course's; `k8s-deployment.yaml` only uses the image name `job-analyzer-ts:latest`.
- `deploy/` holds the VM commands of lectures 47-50 as scripts (image name adapted) plus a clean-up script.
- `npm run samples` rebuilds the sample PDFs; `npm run check:manifests` checks the YAML offline (needs uv).
  The server listens on 8501 like Streamlit, so the Service (80 -> 8501) is unchanged.

## Run it
```sh
npm install
copy .env.example .env      # macOS/Linux: cp .env.example .env ; optional, you can type the key in the page
npm run api                 # OpenAI (as in the course)   or: npm run api:claude   or: npm run api:fake (no key)
npm run web                 # second terminal; open http://localhost:5173
npm run test:fake           # end-to-end test with the fake model
npm run typecheck
```
In VS Code: Terminal > Run Build Task starts the API and the page; F5 "Debug the API" stops on breakpoints in server/.

## Deploy (as in the course: Minikube on a GCP VM)
```sh
eval $(minikube docker-env)
docker build -t job-analyzer-ts:latest .        # Dockerfile.claude for Claude/Gemini: docker build -f Dockerfile.claude ...
kubectl apply -f k8s-deployment.yaml
kubectl port-forward svc/streamlit-service 8501:80 --address 0.0.0.0
```
Then the ELK stack exactly as in the Python folder (namespace `logging`, four `kubectl apply`, Kibana port-forward).
