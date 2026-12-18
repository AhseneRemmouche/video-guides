# Run notes (Project 16, Python)

Verified on Windows 11, uv, Python 3.12.12:

- `uv run pytest -q`: 12 passed (1 warning: langchain-community "is being sunset"; FAISS still works).
  Versions: langchain-classic 1.1.0, langchain-community 0.4.2, langchain-core 1.9.5, langchain-text-splitters 1.2.0,
  langchain-huggingface 1.3.0, sentence-transformers 6.3.0, torch 2.15.0, faiss-cpu 1.16.1, pypdf 7.4.0,
  langchain-groq 1.2.1, langchain-anthropic 1.9.1, flask 3.1.3.
- Sample PDF: 3 pages -> 9 chunks (max 498 characters) -> FAISS index of 9 x 384 vectors (index.faiss 14 KB,
  index.pkl 5 KB); "wheezing and inhalers" retrieves the asthma chunk.
- `scripts/run_offline.py --llm claude` (claude-haiku-5-5, key read from a .env file at run time): 3 real answers,
  including "the context doesn't address investing" for an off-topic question.
- `uv run python app/application.py` fails with `No module named 'app'`; `python -m app.application` works.
- Course code as in the video (`course-video/`) on Python 3.10 with packages published before 2025-05-27
  (langchain 0.3.25, langchain-huggingface 0.2.0 -> sentence-transformers 4.1.0 + torch 2.7.0): PDF loading, index
  build and Flask test client answers with a stand-in LLM. Findings: no chat memory reaches the model; `| safe | nl2br`
  shows a literal "<br>" and lets `<script>` through; the session cookie passes 4 KB after 16 questions; the chain is
  rebuilt for every question (first one 40 s, then about 0.8 s extra each).
- The video's three LangChain imports fail on langchain 1.7.0 (text_splitter, chains, llms).
- `docker build` of this Dockerfile: OK. 610 MB compressed (what ECR stores; the course's image was about 3.4 GB),
  2.63 GB unpacked; torch 2.15.0+cpu, no NVIDIA packages; the container serves the chat page with the notice.
- Trivy via the `aquasec/trivy` image (`--scanners vuln --severity HIGH,CRITICAL`, December 2026): 61 HIGH, 0 CRITICAL,
  all in the Debian 13.7 base packages; 0 in the 109 Python packages.
- `jenkins/jenkins:lts` today is Debian 13 (trixie) without `apt-key`, so line 10 of `course-video/custom_jenkins/Dockerfile`
  fails; `custom_jenkins/Dockerfile` here uses a signed-by keyring and installs only the Docker CLI, Trivy and the AWS CLI.
- The course's Trivy 0.62.1 .deb download now returns 404; `custom_jenkins/Dockerfile` takes `ARG TRIVY_VERSION=0.77.0`.
  It builds: Docker CLI 29.10.2, Trivy 0.77.0, AWS CLI 2.44.1. With the Docker socket mounted the `jenkins` user gets
  "permission denied" until the course's `chown root:docker` + `chmod 660` fix (`commands/fix-docker-sock.sh`).

Read line by line, not run: both Jenkinsfiles.

Not verified: real Groq and Hugging Face endpoint calls; Jenkins with GitHub and AWS credentials; ECR; App Runner;
ECS Express Mode (`commands/ecs-express.sh`). AWS App Runner no longer accepts new customers (existing customers can
continue); AWS suggests ECS Express Mode.
