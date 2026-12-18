# AI Music Composer (Node + TypeScript) · Project 17 of the LLMOps & AIOps Bootcamp guide

The same app as the Python track in TypeScript: LangChain JS calls Groq (`openai/gpt-oss-20b`) or Claude
(`claude-haiku-5-5`, `LLM_PROVIDER=claude`) with the course's four prompts; Tonal turns note names into frequencies;
sine waves and the 32-bit float WAV header are written by hand; midi-writer-js writes a MIDI file with the rhythm and
real chords; an Express 5 server on port 8501 serves one HTML page (replacing Streamlit) and `POST /api/compose`.
Deployment files are the Python track's, except the readiness probe asks `/health`. Guide page 68, TypeScript tab.

## Run it

```sh
npm install
npm run compose -- "a calm piano lullaby" Sad --fake   # no key: writes out/song.wav + out/song.mid
npm test                                               # 9 tests, no key
npm run typecheck
cp .env.example .env                                   # then your Groq key (or LLM_PROVIDER=claude + ANTHROPIC_API_KEY)
npm start                                              # http://localhost:8501
```

VS Code: F5 "Debug the offline compose (fake model)" or "Debug the server (npm start)" + "Open the page in Chrome".
The same four files are in `../vscode/p17-ts`.

## Ship it

Same steps as the Python track (see its README and guide page 68): replace `your-gcp-project-id` in
`kubernetes-deployment.yaml` (line 17) and `.gitlab-ci.yml` (line 9), create the GKE cluster, Artifact Registry
repository, service account + key, GitLab variable `GCP_SA_KEY`, Secret `llmops-secrets`, push. Clean up afterwards.

Never commit `.env` or `gcp-key.json`.
