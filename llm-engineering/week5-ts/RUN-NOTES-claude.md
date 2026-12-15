# Run notes: Claude version (2026-12-15)

Node 24, npm 12. The key was loaded only for the run (`node --env-file=... --import tsx ...`).

| Step | Command | Result |
|------|---------|--------|
| deps | `npm install @huggingface/transformers @anthropic-ai/sdk` | OK. npm blocked the `onnxruntime-node`/`sharp`/`protobufjs` install scripts; the embeddings run anyway |
| types | `npx tsc --noEmit -p tsconfig.json` | 0 errors (the original files and the `*_claude` files) |
| ingest | `npm run ingest:claude` | 3 docs, 3 chunks, 3 vectors of 384 dims (`Xenova/all-MiniLM-L6-v2`, downloaded on the first run), no key needed |
| ask | `rag_claude.ts "Who won the IIOTY award?"` | "Avery Lancaster ... won the Insurellm Innovator of the Year (IIOTY) award in 2023 ... launch of the Markellm marketplace." (correct, `employees/avery-lancaster.md`) |
| ask | `rag_claude.ts "How much is the Professional tier of Carllm?"` | "$2,500 per month and supports up to 10,000 quotes per day." (correct, `products/carllm.md`) |
| ask | `rag_claude.ts "Who is the CTO of Insurellm?"` | "I don't know ..." (correct: the docs name no CTO) |
| api | `server/index_claude.ts`, POST `/api/ask` with a 2-turn history: "And what did they study?" | `{"answer":"Avery Lancaster studied mathematics at the University of Manchester ...","sources":[...]}` (correct) |

Findings
- `@langchain/anthropic` 0.3.x (the line that matches this project's `@langchain/core` 0.3) sends
  `temperature: 1` and `top_p: -1` by default. The API answered
  `400 top_p cannot be set to -1 for this model`. So `rag_claude.ts` calls `@anthropic-ai/sdk`
  directly. `@langchain/anthropic` 1.6 (with `@langchain/core` 1.x, as the course pages use) works without this problem.
- In LangChain.js 1.x, `claude-haiku-5-5` sometimes starts its reply with a `thinking` block. The
  classic `ConversationalRetrievalQAChain` then reads the rephrased follow-up question as an empty string,
  which caused `400 messages.0: user messages must have non-empty content`. On the pages, the Claude TS
  blocks set `thinking: { type: "disabled" }`. Not relevant to this project (it reads only text blocks).
- `@langchain/community` (for `HuggingFaceTransformersEmbeddings`) would not install because of peer
  conflicts with `dotenv` 18. A 15-line `LocalEmbeddings` class is used instead.
- The React app (`web/`) was not rebuilt or opened in a browser. Only the API was exercised.
- Cost: 4 small Haiku calls.
