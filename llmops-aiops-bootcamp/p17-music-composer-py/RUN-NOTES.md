# RUN-NOTES · what was verified, and how (2026-12-16)

Python 3.12 via uv. Locked versions (uv.lock): langchain-core 1.9.5, langchain-groq 1.2.1, langchain-anthropic 1.9.1,
streamlit 1.68.0, music21 10.5.2, synthesizer 0.2.0, scipy 1.18.1, numpy 2.5.5, pytest 9.2.0.

| Check | Command | Result |
|---|---|---|
| Tests (fake model, AppTest, deploy files) | `uv run pytest -v` | 17 passed (`verification/pytest-run.txt`) |
| Offline composer | `uv run python scripts/compose.py "a calm piano lullaby" --style Sad --fake` | 10 s WAV, 1,764,058 bytes, float32 44.1 kHz; MIDI 261 bytes read back by music21 as 2 parts, 8 notes + 4 chords (`compose-fake.txt`) |
| Claude, real API | `LLM_PROVIDER=claude`, key read from an env file at run time, never printed | claude-haiku-5-5: 233 notes, 116.5 s WAV, 2,126-byte MIDI (`compose-claude.txt`). First attempt with max_tokens 1000 returned empty answers (thinking used the budget) -> 4000 + effort low |
| Course code (Python 3.11, langchain 0.3.26, streamlit 1.46.1, music21 9.7.1) with a fake ChatGroq | `video-run.txt`, `apptest-video.txt` | 10 s WAV; empty answers -> ValueError "need at least one array to concatenate"; edge cases of music21 parsing (`music21-edge-cases.txt`) |
| Headless server | `streamlit run app.py --server.headless true` on a spare port | `/_stcore/health` -> ok |
| Docker image | `docker build` + `docker run` | 1.29 GB; imports and WAV generation OK in the container |
| YAML | kubeconform -strict; GitLab CI JSON schema | 4 resources valid; both `.gitlab-ci.yml` (course + this one) valid (`kubeconform.txt`, `ci-schema.txt`) |
| Pipeline `sed` line | run by `tests/test_deploy_files.py` through bash | `:latest` -> `:1a2b3c4d` in the manifest |

Not verified: real Groq calls (no Groq key used; the model name comes from Groq's deprecations page), a real GitLab
pipeline, the GCP resources and the GKE deployment (no cloud resources were created).
