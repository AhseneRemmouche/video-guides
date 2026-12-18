# Project 11 · Flipkart Product Recommender (Node + TypeScript)

A port of the course's Flask app to Express + LangChain.js + prom-client: same prompts, models, k=3, memory,
routes (`/`, `/get`, `/metrics`), metric names, HTML page, port 5000 and image name `flask-app:latest`, so the
course's Kubernetes, Prometheus and Grafana files work unchanged. Companion guide: page 46 of the LLMOps & AIOps
Bootcamp guide (Node + TypeScript tab).

## Run

```sh
npm install
npm test                 # 4 tests, fakes only, no key
npm run typecheck
cp .env.example .env     # your Groq, Hugging Face and Astra DB values
npm run ingest           # once: 450 reviews into Astra DB
npm run dev              # http://127.0.0.1:5000 and /metrics
```

## Docker and Kubernetes

```sh
eval $(minikube docker-env)
docker build -t flask-app:latest .
```

Then the same `kubectl` commands as the Python project (`flask-deployment.yaml`, `prometheus/`, `grafana/`).
