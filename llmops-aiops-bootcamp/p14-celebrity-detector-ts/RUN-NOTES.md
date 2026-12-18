# RUN-NOTES · what was verified, how, and what was not (2026-12-16)

Machine: Windows 11, Node 24, Docker Desktop. Packages: express 5.3, multer 2.5, sharp 0.35.6,
@techstark/opencv-js 4.12.0-release.1, @anthropic-ai/sdk 1.21, @google/genai 3.10, TypeScript 7.0.2, tsx 4.23.

## Verified

| What | How | Result |
|---|---|---|
| Types | `npx tsc` | exit 0 |
| Tests | `npm test` | 6 passed (face box on the cartoon, no face, Groq request JSON + parsing, fallbacks, upload + question over HTTP with a 700 kB hidden field, Claude/Gemini with fake clients) |
| OpenCV.js 5.0.0 | probe | no `CascadeClassifier` -> pinned 4.12.0-release.1 |
| Express form limit | probe with the default `express.urlencoded()` | 413 for a 700 kB field -> `limit: "25mb"` |
| Compiled server | `npm run build`, `node dist/server.js` on a local port | GET / = 200, /static/style.css = 200 |
| Docker image | `docker build`, `docker run` on a local port | 608 MB; GET / = 200; OpenCV.js loaded; blank image -> faceBox null |

## Not verified

- Real Groq, Claude or Gemini calls from the TypeScript code (the Python twins were run for real; the TS ones only with fakes).
- GKE / Artifact Registry / CircleCI deployment (same files as the Python project; not run).
