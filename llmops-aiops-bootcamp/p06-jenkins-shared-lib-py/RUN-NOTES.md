# RUN-NOTES · Project 6 (what was verified, and how)

Date: 2026-12-15, Windows 11, uv, Python 3.11.14 (downloaded by uv).
Code source: Udemy lecture 69 zip, MLOPS-Project-Code commit 66ada25 and Jenkins-Shared-Library commit de3e2ff
(identical to the course's GitHub repos at the time of the video). Application code unchanged; packaging moved from
requirements.txt + setup.py to pyproject.toml (numpy 2.4.6, scikit-learn 1.9.1, joblib 1.6.0 pinned).

## Verified locally
- `uv sync`: flask 3.1.3, joblib 1.6.0, matplotlib 3.11.2, numpy 2.4.6, pandas 3.1.2, scikit-learn 1.9.1, seaborn 0.13.2,
  pytest 9.2.0; project installed in editable mode.
- Real dataset (100,000 rows, course file): `uv run python src/data_processing.py`, `src/model_training.py`,
  `pipeline/training_pipeline.py` all exit 0. Log: Accuracy 0.91655, Precision 0.914972, Recall 0.91655, F1 0.915610
  (matches the course notebook). pandas 3.1 prints a Pandas4Warning for `inplace=True` (data_processing.py line 43): harmless.
- Sample dataset (`scripts/make_sample_data.py`, 3000 rows): accuracy 0.8733.
- `uv run pytest -q`: 3 passed (one sklearn "feature names" warning, harmless).
- `uv run python application.py`: GET / 200, CSS 200, POST with the lecture 74 input -> "Prediction : Low" (same as video).
- `python -m flask --app application run --no-debugger --no-reload` (the VS Code launch config): GET / 200.
- k8s YAML parsed (PyYAML): selector == template labels == service selector (app: flask-app), targetPort == containerPort
  == 5000, nodePort 30080 inside 30000-32767.
- Docker: `python:3.11` could not be pulled (Docker Hub TLS timeout on this corporate network). Same Dockerfile built with
  a cached `python:3.12-slim` base (requires-python relaxed for that test only) and this .dockerignore: image 814 MB,
  /app 196 KB, container answered "Prediction : Low". Without version pins the image installed scikit-learn 1.10.0 and
  printed InconsistentVersionWarning when loading the 1.9.1 model; with the pins: no warning.

## Checked by reading only
- `jenkins-shared-library/vars/*.groovy`, `Jenkinsfile`, `extension/` (no Groovy or Jenkins available here).
  `kubeconfig` step: Kubernetes plugin; `docker.build` / `docker.withRegistry`: Docker Pipeline plugin.
- `server/*.sh`: from the course's DOCUMENTATION.md and docs.docker.com, minikube.sigs.k8s.io, kubernetes.io.

## Not run (needs cloud accounts)
GCP VM and firewall, Jenkins setup, Docker Hub push, Minikube deployment, port-forward, GitHub webhook.

## Not included
- artifacts/raw/data.csv (20 MB): Udemy lecture 69 resources (DATASET/data.csv) or
  github.com/data-guru0/MLOPS-Project-Code (artifacts/raw/data.csv). Or run scripts/make_sample_data.py.
- artifacts/processed and artifacts/models: created by `uv run python pipeline/training_pipeline.py`.
- No secrets anywhere: replace the placeholders <your-github-user>, <your-dockerhub-user>, <your-vm-user>,
  <VM_EXTERNAL_IP>, <YOUR_PUBLIC_IP>; tokens go into Jenkins credentials only.
