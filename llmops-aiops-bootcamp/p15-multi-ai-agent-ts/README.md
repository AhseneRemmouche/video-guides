# Multi AI Agent (Node + TypeScript) · Project 15 of the LLMOps & AIOps Bootcamp guide

A port of the course's Multi AI Agent (Section 16, guide pages 58-61): the same ReAct agent with LangChain.js
`createAgent` (LangGraph.js), Groq or Claude, optional Tavily web search, behind a Hono server with zod validation.
One process on port 8501 serves the page (`public/index.html`), `GET /models`, `GET /healthz` and `POST /chat` with
the same JSON and the same 200/400/422/500 answers as the FastAPI backend.

## Run it

```sh
npm install
cp .env.example .env          # then put your own keys in .env
npm run typecheck             # tsc --noEmit
npm test                      # 7 tests with a fake model, no key
npm start                     # http://localhost:8501
npx tsx --env-file=.env tools/run-claude-real.ts   # one real Claude call
```

VS Code: F5 "Tests: agent with fake model" or "Server: npm start" (breakpoint in `src/agent.ts` at
`agent.invoke(state)`). The same four files are in `../vscode/p15-ts`.

## Docker and shipping

```sh
docker build -t multi-ai-agent-ts:local .
docker run --rm -p 8501:8501 --env-file .env multi-ai-agent-ts:local
```

The Jenkinsfile and `custom_jenkins/Dockerfile` are the same as in the Python track; the task definition maps only
port 8501 and adds a health check on `/healthz`. Follow the Python README's "Ship it" steps.

Never commit `.env`.
