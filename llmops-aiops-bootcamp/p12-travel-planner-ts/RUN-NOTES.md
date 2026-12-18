# RUN-NOTES · Project 12, Node + TypeScript (what was verified, and how)

Date: 2026-12-15/16, Windows 11, Node 24. Packages: @langchain/core ^1.5.5, @langchain/groq ^1.3.4,
@langchain/anthropic ^1.6.9; dev: tsx ^4.23.16, typescript ^7.0.2, @types/node ^24.19.5 (exact versions in package-lock.json).

## Verified locally
- `npx tsc --noEmit`: exit 0.
- `npm test`: 5 passed (prompt, planner end to end with FakeListChatModel, CustomException, log line format, web server:
  page, warning and itinerary).
- `npm run fake`: same log lines and history as the Python version.
- Server on a spare port: GET /healthz -> ok; POST with empty fields -> 400 {"warning":"Please fill City or Interest to
  move forward"}; POST without a Groq key -> 500 with "CustomException: Failed to create itineary | Error: Groq API key
  not found ..."; stopped by PID.
- Docker: image built (node:24-slim, 584 MB); container answered /healthz and the empty-form warning.

## Not run
- Real Groq or Claude calls from this port (the Python version made one real Claude call).
- GCP VM, Minikube, the ELK stack (see the Python project's RUN-NOTES).
