# RUN-NOTES · what was verified, and how (2026-12-15/16)

Node 24.22.1. Installed with `npm install` (versions in package-lock.json): @langchain/core 1.5.5, @langchain/groq 1.3.4,
@langchain/anthropic 1.6.9, zod 4.6.7, hono 5, @hono/node-server 2, react 19, vite 8, typescript 7.0.2, tsx 4.

| Check | Command | Result |
|---|---|---|
| Type-check | `npm run typecheck` | 0 errors |
| Fake model, 7 cases | `npm run test:fake` | the 6 generator cases of the Python test as expected; POST /api/quiz 200 with 2 questions; Paris + London scored 50; CSV header matches Python (`tests/output/ts_fake_output.txt`; the serveStatic line is a warning because web/dist did not exist yet) |
| Build | `npm run build` | web/dist, about 223 kB JS |
| Live server, fake model | `LLM_PROVIDER=fake` + `npm start` on a spare port, curl | /api/health {"ok":true}, page title "Study Buddy AI", POST /api/quiz fill-in -> 2 questions |
| Claude, real API | `node --env-file=.env --import tsx tests/run_claude_real.ts` (key read at run time, never printed) | claude-haiku-5-5: valid MCQ (`ts_claude_output.txt`) |
| Docker image | `docker build` + `docker run -e LLM_PROVIDER=fake` | 693 MB, /api/health {"ok":true}, page title "Study Buddy AI" |

Not verified: real Groq calls (no Groq key used), the Jenkins pipeline, Argo CD and the GCP VM. The infra files are
identical to the Python project's, where they were parsed and checked with kubeconform.
