# Project 12 · AI travel itinerary planner (Node + TypeScript port)

Companion project for the LLMOps & AIOps Bootcamp guide, Project 12 (Udemy section 13, lectures 196-211).
The walkthrough is the Node + TypeScript tab of the guide page `50-p12-build.html`.

A port of the course's Python planner to LangChain.js: the same prompt, TravelPlanner class, log lines and Groq/Claude
switch. Streamlit is Python-only, so `src/server.ts` serves a small page (`public/index.html`) on port 8501. The image
name and port are the course's, so `k8s-deployment.yaml` and the four ELK files are used unchanged.

## Run locally

Needs Node.js 24.

```sh
npm install
copy .env.example .env        # macOS/Linux: cp .env.example .env ; then put your key in .env
npm run fake                  # whole planner with a fake model: no key, no cost
npm test                      # 5 tests (node:test)
npm run typecheck             # tsc --noEmit
npm start                     # http://localhost:8501 (Groq)   ·   npm run start:claude  (Claude)
```

VS Code: `.vscode` has tasks (Ctrl+Shift+B starts the server) and debug configurations (F5) for the server, the server
with Claude, the fake-model run and Chrome on localhost:8501.

## Docker and deployment

```sh
docker build -t p12-travel-planner-ts:test .
docker run --rm -p 8501:8501 --env-file .env p12-travel-planner-ts:test
```

On the VM, `deploy/4-deploy-app.sh` builds this folder as `streamlit-app:latest`; everything else in `deploy/` is the
same as in the Python project. A VM costs money: delete it when you are done.
