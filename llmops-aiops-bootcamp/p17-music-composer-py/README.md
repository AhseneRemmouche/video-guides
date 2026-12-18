# AI Music Composer (Python + uv) · Project 17 of the LLMOps & AIOps Bootcamp guide

A Streamlit app: describe a piece and pick a style; a chat model (Groq `openai/gpt-oss-20b` by default, or Claude
`claude-haiku-5-5`) writes a melody, chords, a rhythm and a style summary; music21 turns note names into
frequencies, the `synthesizer` package makes half a second of sine wave per note, SciPy writes a 32-bit float WAV
that plays in the page. Delivered with Docker, GitLab CI/CD, Artifact Registry and GKE, as in Section 18 of the
course (guide pages 66-68).

Course code (repo data-guru0/AI-MUSIC-COMPOSER, commit 7e2e810) with these changes, each marked in the file:
- `ChatPromptTemplate` from `langchain_core` (LangChain 1.x removed `langchain.prompts`);
- Groq model `openai/gpt-oss-20b` (the course's `llama-3.1-8b-instant` was shut down on 2026-08-16), overridable with `GROQ_MODEL`;
- `LLM_PROVIDER=claude` switches to `ChatAnthropic` (max_tokens 4000, effort low; answers read with `.text`);
- a clear message instead of a NumPy crash when the model sends no playable notes;
- a MIDI download that uses the rhythm and plays chords as chords (`notes_to_midi_bytes`);
- `pyproject.toml` + `uv.lock` instead of `requirements.txt` + `setup.py`; uv-based Dockerfile with cached layers;
- readiness probe on `/_stcore/health`; pipeline tags every image with `$CI_COMMIT_SHORT_SHA` so each push is really deployed.

## Run it

```sh
uv sync                                                              # Python 3.12 + locked packages into .venv
uv run python scripts/compose.py "a calm piano lullaby" --style Sad --fake   # no key: writes out/song.wav + out/song.mid
uv run pytest -v                                                     # 17 tests, no key
cp .env.example .env                                                 # then your Groq key (or LLM_PROVIDER=claude + ANTHROPIC_API_KEY)
uv run streamlit run app.py                                          # http://localhost:8501
```

VS Code: open the folder, select `.venv` as interpreter, F5 "Compose offline (fake model, no key)" or
"Streamlit: app.py" (breakpoints work in `app/`), Ctrl+Shift+B runs the app. The same four files are in `../vscode/p17-py`.

## Ship it (as in the course)

1. Replace `your-gcp-project-id` in `kubernetes-deployment.yaml` (line 17) and `.gitlab-ci.yml` (line 9).
2. Google Cloud: GKE cluster `llmops` (us-central1), Artifact Registry Docker repo `llmops-repo`, a service account
   (Artifact Registry Writer + Kubernetes Engine Developer) and its JSON key `gcp-key.json` (never committed).
3. GitLab: public project, push; CI/CD variable `GCP_SA_KEY` = `base64 -w 0 gcp-key.json`, masked.
4. Cloud Shell: `kubectl create secret generic llmops-secrets --from-literal=GROQ_API_KEY=...`.
5. Push: the pipeline builds, pushes and deploys. Open the LoadBalancer's external IP. Full steps: guide page 68.
6. Clean up: delete the cluster, the repository and the key.

Never commit `.env` or `gcp-key.json`. `.dockerignore` keeps them out of the image.
