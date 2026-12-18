# RUN-NOTES · what was verified, and how (2026-12-16)

Node 24. Installed versions (package-lock.json): @langchain/core 1.5.5, @langchain/groq 1.3.4,
@langchain/anthropic 1.6.9, express 5.3.0, tonal 6.19.1, midi-writer-js 3.2.1, tsx 4.23.16, typescript 5.9.3.

| Check | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | clean |
| Tests (fake model, real Express app on a free port) | `npm test` | 9 passed (`verification/ts-test.txt`) |
| Offline composer | `npm run compose -- "a calm piano lullaby" Sad --fake` | 10 s WAV, 1,764,044 bytes (14 bytes less than SciPy's: shorter fmt chunk, no fact chunk); 213-byte MIDI (`compose-fake-ts.txt`) |
| Claude, real API | `LLM_PROVIDER=claude`, key read from an env file at run time, never printed | claude-haiku-5-5: 192 notes, 96 s WAV (`compose-claude-ts.txt`) |
| Docker image | `docker build` + `docker run` on a spare port | 535 MB; page served (title "AI Music Composer") |
| YAML | kubeconform -strict; GitLab CI JSON schema | valid (`kubeconform.txt`, `ci-schema.txt`) |

Not verified: real Groq calls, a real GitLab pipeline, the GCP resources and the GKE deployment.
