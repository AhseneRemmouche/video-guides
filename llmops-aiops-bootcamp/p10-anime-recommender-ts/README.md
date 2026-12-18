# Project 10 · AI Anime Recommender (Node + TypeScript)

A TypeScript port of the course's anime recommender: same dataset, same clean-up, same prompt, same model
(Llama 3.1 8B on Groq through `@langchain/groq`). Embeddings come from the same `all-MiniLM-L6-v2` model, run
locally with Transformers.js (`Xenova/all-MiniLM-L6-v2`); the vector store is a JSON file
(`vector_store/store.json`) searched by cosine similarity; a small `node:http` server serves `public/index.html`
and `POST /api/recommend` on port 8501 instead of Streamlit, so the course's `llmops-k8s.yaml` works unchanged.

Companion guide: page 42 of the LLMOps & AIOps Bootcamp guide ("Project 10 · Project Build", TypeScript tab).

## Run locally (Node 24, runs .ts files directly)

```sh
npm install
cp .env.example .env          # Groq key, only needed for real answers
npm run build:store           # 269 vectors -> vector_store/store.json
npm run dev                   # http://localhost:8501
npm run typecheck
npm test                      # 4 tests, fake LLM, no key needed
```

npm 12 reports two blocked install scripts (onnxruntime-node, protobufjs); nothing needs approving.

## Docker and Kubernetes

```sh
docker build -t llmops-app:latest .
docker run --rm -p 8501:8501 --env-file .env llmops-app:latest
```

VM, Minikube and Grafana commands: `commands/` and guide pages 41-42.
