# RUN-NOTES · what was verified, how, and what was not (2026-12-15)

Machine: Windows 11, Node 24, npm 12.1.0. Packages: @langchain/core 1.5.5, @langchain/groq 1.3.4,
@huggingface/transformers 4.3.2, csv-parse 7.0.3, typescript 7.0.2, @types/node 26.6.12.

## Verified

| What | How | Result |
|---|---|---|
| Types | `npm run typecheck` (`tsc --noEmit`) | no errors |
| Tests | `npm test` (node:test, fake chat model) | 4/4 pass: build twice = 269 rows, retriever returns 4 rows with Naruto, chain with fake LLM (prompt has 4 rows), HTTP server page + /api/recommend |
| Build pipeline | `npm run build:store` | 269 vectors of 384 numbers, store.json about 2.4 MB |
| Kubernetes YAML | kubeconform -strict | 2 valid resources |

## Not verified

- Real answers from Groq (no call made on purpose).
- This Dockerfile was not built.
- GCP VM, Minikube deployment and Grafana Cloud.
