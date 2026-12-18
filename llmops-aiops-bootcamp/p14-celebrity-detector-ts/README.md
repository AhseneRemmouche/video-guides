# Project 14 · Celebrity Detector and Q&A (Node + TypeScript port)

The guide's port of the course's Flask app to Express: OpenCV.js (WebAssembly) runs the same Haar cascade,
sharp decodes and encodes the JPEGs, `fetch` sends the same JSON to Groq (`qwen/qwen3.8-27b`), and
`LLM_PROVIDER=claude|gemini` switches to Claude or Gemini. The Kubernetes file and the CircleCI pipeline are the
same as in the Python project; only the Dockerfile differs.

Companion guide: page 57 of the LLMOps & AIOps Bootcamp guide (tab "Node + TypeScript").

## Folders

| Folder / file | What it is |
|---|---|
| `src/imageHandler.ts` | port of `image_handler.py` (OpenCV.js 4.12, pinned: 5.0 has no CascadeClassifier) |
| `src/celebrityDetector.ts`, `src/qaEngine.ts` | ports of the two Groq classes |
| `src/claude.ts`, `src/providers.ts` | Claude / Gemini twins and the provider switch |
| `src/page.ts`, `public/style.css` | port of `templates/index.html`; the course's CSS |
| `src/server.ts` | port of `create_app()` + `routes.py` + `app.py` (Express + multer, urlencoded limit 25 MB) |
| `models/haarcascade_frontalface_default.xml` | OpenCV's frontal face cascade (from OpenCV 4.x, Intel license header) |
| `test/` | 6 tests with node:test (fake fetch, fake SDK clients, real HTTP server on a free port) |
| `Dockerfile` | node:24-slim, `npm ci`, build, prune |
| `commands/` | git, Google Cloud, Secret, base64 and clean-up commands (placeholders only) |
| `.vscode/` | extensions, settings, tasks, launch (also in `../vscode/p14-ts/`) |

## Run locally

```sh
npm install
cp .env.example .env      # Groq key (only needed for real answers)
npm run dev               # http://localhost:5000
npm run typecheck
npm test                  # 6 tests, no key needed
npm run build && npm start
docker build -t llmops-app:latest . && docker run --rm -p 5000:5000 --env-file .env llmops-app:latest
```
