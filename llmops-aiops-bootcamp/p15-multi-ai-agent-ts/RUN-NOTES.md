# RUN-NOTES · what was verified, and how (2026-12-16)

Node 24, npm. Main packages: langchain 1.6, @langchain/langgraph 1.8, @langchain/groq 1.3, @langchain/anthropic 1.6,
@langchain/tavily 1.2, hono 5.0, @hono/node-server 2.1, zod 4.6, typescript 7.0, tsx 4.23 (exact versions in
package-lock.json).

| Check | Command | Result |
|---|---|---|
| Types | `npm run typecheck` | clean |
| Agent + API | `npm test` | 7 passed (`tests/output/npm_test_output.txt`): fake tool-calling model + fake search, 200/400/422/500, page, model list, health check |
| Server | `npm start` with `PORT` on a spare port | `/healthz` ok, `/models` list, unknown model -> 400 |
| Claude, real API | `npx tsx --env-file=<.env> tools/run-claude-real.ts` (key read at run time) | claude-haiku-5-5 answered |
| Docker image | `docker build` + `docker run` on a spare port | 619 MB, health ok |
| Task definition | botocore Stubber (Python track's test, same check) | valid for the ECS API |

Not verified: real Groq and Tavily calls, the Jenkins pipeline, SonarQube, AWS.
