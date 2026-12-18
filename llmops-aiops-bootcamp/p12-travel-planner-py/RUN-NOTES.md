# RUN-NOTES · Project 12, Python (what was verified, and how)

Date: 2026-12-15/16, Windows 11, uv 0.11.7, Python 3.12.12 (downloaded by uv).
Packages (uv.lock): langchain-core 1.9.5, langchain-groq 1.2.1, langchain-anthropic 1.9.1, streamlit 1.68.0,
python-dotenv 1.2.4; dev: pytest, pyyaml.

## Verified locally
- `uv sync`: OK, project installed in editable mode (hatchling, packages = ["src"]).
- `uv run python tests/run_with_fake_llm.py`: make_llm() builds ChatGroq openai/gpt-oss-120b; the fake model receives a
  SystemMessage with Delhi + "Red Fort, Lotus Temple" and the fixed HumanMessage; 5 log lines on stdout; history =
  HumanMessage, HumanMessage, AIMessage.
- `uv run pytest -q`: 6 passed (prompt, end-to-end, list reply -> text, model error -> CustomException format,
  log line format on stdout and in logs/log_DATE.log, Streamlit page via AppTest).
- `uv run streamlit run app.py --server.headless=true --server.port 18513`: /_stcore/health -> ok; stopped by PID.
- `uv run python tools/check_manifests.py`: 19 objects, problems: 0.
- One real call with LLM_PROVIDER=claude (claude-haiku-5-5, key read at run time from a local .env): 200 OK, a
  484-character Markdown itinerary for Delhi. The root logger at INFO also prints httpx "HTTP Request: POST ..." lines.
- Docker: image built (python:3.12-slim, 1.46 GB); container answered /_stcore/health with ok; a TravelPlanner created
  inside it printed its log line on stdout and wrote the same line to logs/.
- The course's own code (repo-pinned langchain 0.2.16, langchain-groq 0.1.9, streamlit 1.37.1, Python 3.12) with a fake
  model: works with a dummy key; without a key the import fails (ValidationError "Did not find groq_api_key");
  invoke returns AIMessage (not a dict); "Red Fort , Lotus Temple," gives ['Red Fort', 'Lotus Temple', '']; AppTest of
  the page passed.

## Not run
- Real Groq calls (no Groq key on this computer). Groq's deprecation page lists llama-3.3-70b-versatile and
  llama-3.1-8b-instant as shut down on 2026-08-16 for free/developer tiers, replacement openai/gpt-oss-120b / -20b.
- GCP VM, firewall rule, Minikube, kubectl apply, the ELK stack and Kibana (needs a cloud account; kubectl dry-run
  needs a cluster). deploy/*.sh follow the course and docs.docker.com, minikube.sigs.k8s.io, kubernetes.io.
