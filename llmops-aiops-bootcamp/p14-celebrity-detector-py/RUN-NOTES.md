# RUN-NOTES · what was verified, how, and what was not (2026-12-16)

Machine: Windows 11, uv, Python 3.12.12, Docker Desktop. Packages: Flask 3.1.3, Werkzeug 3.1.9, opencv-python
4.14.0, numpy 2.5.5, requests 2.34.2, python-dotenv 1.2.4, pytest 9.2.0, anthropic 2.21.0, google-genai 3.10.0.

No Groq call was made: every Groq request went to a fake HTTP response.

## Verified

| What | How | Result |
|---|---|---|
| Course code, unpinned requirements | `course-video/` in a fresh venv | opencv-python 5.1.0 installed; `cv2.CascadeClassifier` -> AttributeError |
| Course code, `opencv-python<5` | same, on the cartoon face (400 px) | 4.14.0: box [37, 33, 332, 332], 16,703 JPEG bytes |
| Course `create_app()` | Flask test client, `GET /static/style.css` | 404 (static folder defaults to `app/static`); fixed with `static_folder=` -> 200 |
| Tests | `uv run python -m pytest -q` | 16 passed (OpenCV, request JSON, parsing, fallbacks, both forms, CSS, 700 KB hidden field, Claude/Gemini with fake clients) |
| Course quirk | test client, white picture | the vision model is still called; "No face detected" is not shown (template shows results only with a photo) |
| Flask form limit | 700 KB urlencoded hidden field | 200 (Flask 3.1's 500 KB limit applies to multipart only) |
| Routes | `flask --app app routes` | `main.index` GET, POST `/` + static |
| Kubernetes + CircleCI YAML | `tools/check_manifests.py`; kubeconform -strict (Docker) | problems: none; 2 resources valid |
| Docker image | `docker build`, `docker run` on a local port | 1.49 GB; GET / = 200; OpenCV 4.14 in the container found the face; Python 3.10.22; `.env` not in the image; log shows "Debug mode: on" |
| Claude / Gemini (real) | one call each, keys read at run time from a local .env | Claude: "Unknown" for the cartoon; Gemini: "Saitama" (hallucination); both answered a question correctly (`tests/outputs/real-claude-gemini.txt`) |
| Groq models | Groq deprecations and models pages (2026-12-16) | Llama 4 Maverick shut down 03/09/26; current vision model qwen/qwen3.8-27b (preview, reasoning, `reasoning_effort: "none"`) |

## Not verified

- A real Groq call (no key used on purpose).
- `circleci config validate` (CLI not installed; the YAML was parsed and checked instead).
- GCP APIs, GKE cluster, Artifact Registry, service account, CircleCI pipeline, Kubernetes Secret, LoadBalancer
  (need cloud accounts and cost money). The `gcloud` commands in `commands/gcp-setup.sh` were not run.
