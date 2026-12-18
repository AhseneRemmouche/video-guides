# Run notes (Project 11, TypeScript)

Verified on Windows 11 with Node 24:

- `npm test`: 4 of 4 pass (converter 450 documents / 9 products; ingestion true/false; chain: 1 model call, then
  rewrite + answer with history; Express routes and `/metrics` with http_requests_total 1 and predictions_total 1).
- `npm run typecheck` (TypeScript 7): no errors. `npm run build`: OK.
- `docker build` of this Dockerfile: OK; `dist/app.js` imports in the container.

Not verified: real Groq, Hugging Face inference API and Astra DB calls; deployment.

Notes:
- `createRetrievalChain` from @langchain/classic 1.0.66 passes only the question string to a history-aware
  retriever (its retriever check accepts any runnable), so `src/ragChain.ts` writes the two steps out with
  RunnableSequence / RunnablePassthrough.assign.
- The fake chat model overrides `_generate` (LangChain.js FakeListChatModel does not call `_call`).
- dotenv stays on 16.x because a peer dependency of @langchain/community requires it.
