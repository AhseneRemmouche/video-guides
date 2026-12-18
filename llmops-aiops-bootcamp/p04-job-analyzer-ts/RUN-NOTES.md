# RUN-NOTES · what was verified, and how (2026-12-15)

Node 24.22.1, npm 12.1.0. Installed with `npm install` (versions in package-lock.json): hono 5, @hono/node-server 2,
openai 7, @anthropic-ai/sdk 1.21, @google/genai 3.10, unpdf 3.1, react 19, vite 8, typescript 7, tsx 4.

| Check | Command | Result |
|---|---|---|
| Type-check | `npm run typecheck` | 0 errors |
| Build the page | `npm run build` | dist/web (index.html, 1 CSS, 1 JS of 222 kB) |
| Agent + HTTP API with the fake model | `npm run test:fake` | data engineer vs ML engineer = 21/100 rejected (same as the Python version); fenced replies accepted; POST /api/analyze 200; no files 400; no key 400 (`tests/fake_run_output.txt`) |
| Live server | `PORT=8598 npm run api:fake` + curl | /api/health ok, /api/config, multipart POST with the sample PDFs = 21/100, the built page served at / |
| Claude, real API | one run, key read at run time from a local .env (never printed) | claude-haiku-5-5: 8/100 |
| Gemini, real API | one run | gemini-3.5-flash-lite: 12/100; two of the 14 skill calls got HTTP 429 (free tier: 15 requests per minute, one analysis = 15 calls) and were scored 0, exactly like the Python code does |
| Sample PDFs from TypeScript | `npm run samples` | byte-identical to the PDFs made by the Python script |
| Manifests in this folder | `uv run --no-project --with pyyaml python tools/check_manifests.py` | 19 objects, problems 0 (`tools/check_manifests_output.txt`) |
| deploy/*.sh | `bash -n` on each script | syntax OK (not run: they need the GCP VM) |

Not verified: the OpenAI call (no OpenAI account), `docker build` (no Docker daemon here), deployment on Minikube/GCP.
