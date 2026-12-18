# What was run (Windows 11, Node 24, TypeScript 7, December 2026)

- `npm run typecheck`: no errors. `npm run check`: 15/15 checks passed (fakes, plus the real HTTP server on a free port).
- `npm run claude:real` (key passed by env file): one real Claude and one real Gemini call, 35 tags each.
- `docker build` + `docker run`: `/healthz` answered `{"status":"ok"}`; image 575 MB.

Not run: real OpenAI calls, a browser test of public/app.js, Jenkins, Docker Hub push, Argo CD, GCP, the webhook.
