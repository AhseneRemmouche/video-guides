# RUN-NOTES · what was verified, how, and what was not (2026-12-15)

Machine: Windows 11, uv, Python 3.12.12 (Runs today) and 3.10 (course pins), Docker Desktop 29.
Runs today packages (uv.lock): langchain-core 1.9.5, langchain-chroma 1.2.0, langchain-text-splitters 1.2.0,
langchain-groq 1.2.1, langchain-huggingface 1.3.0, sentence-transformers 6.3.0, chromadb 1.5.9, streamlit 1.68.0,
pandas 3.1.2, torch 2.15.0, pytest 9.2.0.

No Groq call was made: every LLM call went to a fake model. Embeddings ran locally (Hugging Face cache).

## Verified

| What | How | Result |
|---|---|---|
| Course code, pinned requirements (Python 3.10) | `course-video/run_video_fake.py` with a fake ChatGroq | works; 269 vectors after the first build, 538 after a second build (duplicates); Naruto query context: Naruto, Naruto, Ninin ga Shinobuden, Ninin ga Shinobuden; deprecation warnings for `Chroma`, `persist()` and `Chain.__call__` |
| Lecture 171 errors | pandas 2.2 / course logger | `error_bad_lines` -> TypeError (fixed with `on_bad_lines='skip'`); `get_logger()` without a name -> TypeError |
| No key | `ChatGroq(api_key=None)` | raises in both environments ("Did not find groq_api_key" / GroqError) |
| Runs today tests | `uv run pytest -v` | 5 passed (data loader, build twice = 269, retriever finds Naruto, pipeline with fake LLM and 4 rows in the prompt, Streamlit AppTest) |
| Streamlit headless | `streamlit run app/app.py --server.headless=true --server.port 18511` | `/_stcore/health` = ok, page served |
| Kubernetes YAML | `yaml.safe_load_all`, kubeconform -strict | Deployment + Service, 2 valid |
| Course Dockerfile | `docker build --check` | no warnings (not built: produces the 6.7 GB CUDA-torch image) |
| Runs today Dockerfile | `docker build` | builds; torch 2.15.0+cpu, no NVIDIA packages, chroma_db built inside the image ; image 2.76 GB on disk (about 640 MB compressed; 5.1 GB before `UV_NO_CACHE=1`); `docker run` + `/_stcore/health` = ok after about 8 s |

## Not verified

- Real answers from Groq (key not used on purpose).
- GCP VM, firewall rule, Minikube deployment, port-forward, Grafana Cloud and the k8s-monitoring Helm chart (need cloud accounts).
