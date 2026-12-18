# Run notes (Project 11, Python)

Verified on Windows 11, uv, Python 3.12.12:

- `uv run --all-groups pytest -q`: 18 passed (8 LangChain deprecation warnings for RunnableWithMessageHistory /
  InMemoryChatMessageHistory; both still work in LangChain 1.x).
  Versions: langchain-classic 1.1.0, langchain-core 1.9.5, langchain-astradb 1.1.0, langchain-groq 1.2.1,
  langchain-huggingface 1.3.0, flask 3.1.3, prometheus-client 0.27.0, pandas 3.1.2.
- `scripts/run_offline.py` (default and `--llm claude` with model claude-haiku-5-5): app served, 3 real answers,
  `/metrics` showed http_requests_total 1.0 and predictions_total 3.0.
- Course code as in the video with the course's pinned requirements (Python 3.10, langchain 0.2.16): imports,
  ingestion of 450 documents (in-memory store), Flask test client answers with a fake LLM.
- `docker build` of this Dockerfile: OK (image 1.1 GB, .venv 389 MB, no PyTorch); imports checked in the container.
- kubeconform -strict on all YAML: 8 resources valid. `promtool check config` (Prometheus 3.17) on both
  prometheus.yml variants: SUCCESS.

Not verified: real Groq, Hugging Face inference API and Astra DB calls; the GCP VM, firewall rule, Minikube
deployment and the Grafana UI.

Facts found while testing (details in the guide):
- The stuff chain puts only the review text into the prompt; product names (metadata) never reach the model.
  Fix: `document_prompt=PromptTemplate.from_template("Product: {product_name}\nReview: {page_content}")`.
- First question = 1 model call; follow-up = rewrite call (used only for retrieval) + answer call.
- The session id is hard-coded ("user-session"): all visitors share one history.
- The dataset holds only 9 headsets (50 reviews each); TV or clothes questions cannot be grounded.
