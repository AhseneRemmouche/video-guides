# RUN-NOTES · what was verified, and how (2026-12-15)

Machine: Windows 11, uv 0.11.7, Python 3.11.14 (uv-managed, same minor version as the Dockerfile's python:3.11-slim).
Installed with `uv venv --python 3.11` + `uv pip install -e .` + `uv pip install -r requirements-claude.txt`:
streamlit 1.68.0, langchain-openai 1.8.10, langchain-core 1.9.5, pypdf 7.4.0, langchain-anthropic 1.9.1,
langchain-google-genai 4.6.0.

| Check | Command | Result |
|---|---|---|
| Course agent end to end, fake model in place of ChatOpenAI (no key, no cost) | `uv run python tests/run_with_fake_llm.py` | PDF + TXT paths work; 15 model calls, 3 worker threads; data engineer vs ML engineer = 21/100 rejected (`tests/fake_run_output.txt`) |
| Fenced JSON reply (```json) in the course code | same script | `Expecting value: line 1 column 1` -> CustomException (course bug; the Claude twin strips fences) |
| Clicking Analyze without files (course app.py) | `uv run python tests/run_ui_apptest.py` | error box AND an exception "Anlaysis failed" (no `st.stop()` after `st.error`); app_claude.py stops cleanly (`tests/ui_run_output.txt`) |
| CustomException outside an except block | fake script, case 6 | AttributeError 'NoneType' object has no attribute 'tb_frame' |
| Live server | `uv run streamlit run app.py --server.headless=true --server.port 8599` | `/_stcore/health` = ok |
| extras/logger.py | imported and logged one line | line printed on stdout and written to logs/ |
| Manifests | `uv run --with pyyaml python tools/check_manifests.py` | 19 objects parse; selectors match; every Service targetPort is opened by its pod; embedded filebeat.yml parses; problems 0 (`tools/check_manifests_output.txt`) |
| Claude + Gemini twin, real API | one run each, keys read at run time from a local .env (never printed) | claude-haiku-5-5: 7/100; gemini-3.5-flash-lite: 12/100 (`tests/real_run_output.txt`) |
| deploy/*.sh | `bash -n` on each script | syntax OK (not run: they need the GCP VM) |

Not verified here (needs a cloud account or a running cluster): the OpenAI call itself (no OpenAI account; the
code is the course's), `docker build` (Docker daemon not running on this machine), `kubectl apply`
(`--dry-run=client` still needs an API server for discovery), Minikube on a GCP VM, Filebeat -> Logstash ->
Elasticsearch -> Kibana at run time.

Findings worth knowing:
- The app's own log lines go to `logs/log_*.log` inside the container, not to stdout, so Filebeat (which reads
  container stdout/stderr from /var/log/containers) never ships them. `extras/logger.py` adds a stdout handler.
- Kibana 7.17.0 accepts Elasticsearch 8.11.1 on purpose (Kibana 7.17 source: "Accept the next major version of ES",
  the upgrade bridge). Elastic recommends one version for the whole stack.
- Gemini free tier allows 15 requests per minute for gemini-3.5-flash-lite; one analysis makes 1 + (number of skills)
  calls, so two analyses in a row can hit HTTP 429. In the Python code a failed skill call silently scores 0.
