# RUN-NOTES (2026-12-15)

Node 24.22.1, npm 12.1.0; hono 5.0.3, @hono/node-server 2.1.13, prom-client 15.1.3, typescript 7.0.2, tsx 4.23.16.

| Check | Result |
|---|---|
| `npx tsc --noEmit` | no errors |
| `npm test` (5 tests: health, valid signature forwarded byte-for-byte without GitHub headers, wrong signature 401, missing signature 401, metric names) | 5 passed |
| `npm run build` | `dist/main.js` |
| Local chain: this gateway on :8000 -> Python webhook service on :8001 -> Redis | 200, PR row stored, `analyze_pr` message on the `webhook` queue; wrong secret -> 401 |

| `docker build -f services/gateway/Dockerfile .` (repo root) + `docker run` | image built (346 MB); `/health` -> ok, unsigned POST -> 401 |

Not verified: running it on EKS.
