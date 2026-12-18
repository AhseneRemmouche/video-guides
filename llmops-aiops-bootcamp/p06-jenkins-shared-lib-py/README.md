# Project 6 · Reusable CI/CD with Jenkins shared libraries (Python + uv)

Companion project for the LLMOps & AIOps Bootcamp guide, Project 6 (Udemy section 7, lectures 69-86).
The full walkthrough is the guide page `23-p06-build.html`.

## What is here

| Folder | What it is | Becomes |
|---|---|---|
| `mlops-project/` | The ML app: data processing, training pipeline, Flask web page, Dockerfile, `k8s/` manifests, `Jenkinsfile` | GitHub repo 1 (project code) |
| `jenkins-shared-library/` | The four reusable pipeline steps in `vars/` (same code as the course) | GitHub repo 2 (shared library) |
| `extension/` | Not in the video: `k8sRestart.groovy` and an extra stage that restart the Deployment so a new `:latest` image is really used | add to repo 2 / the Jenkinsfile if you want it |
| `server/` | The shell commands for the GCP VM (Docker, Minikube, kubectl, Jenkins, kubeconfig, port-forward, webhook test) | run them on the VM |

## Run the ML app locally (Windows, macOS, Linux)

Needs [uv](https://docs.astral.sh/uv/). uv downloads Python 3.11 itself.

```sh
cd mlops-project
uv sync                                   # .venv with Python 3.11 and the packages in uv.lock
# data: copy the course's data.csv to artifacts/raw/data.csv (see below), or make a small sample:
uv run python scripts/make_sample_data.py
uv run python pipeline/training_pipeline.py   # writes artifacts/processed/*.pkl, artifacts/models/model.pkl, logs/
uv run pytest -q                          # 3 checks of the web app
uv run python application.py              # open http://localhost:5000
```

Open `mlops-project` in VS Code: the `.vscode` folder has the recommended extensions, tasks
(Terminal > Run Task) and two debug configurations (F5): the training pipeline and the Flask app.

### The dataset is not included

The real file (`data.csv`, 100,000 rows, about 20 MB) comes with the course: the resources of Udemy lecture 69
(`DATASET/data.csv`) or the course repo `github.com/data-guru0/MLOPS-Project-Code` (`artifacts/raw/data.csv`).
Put it at `mlops-project/artifacts/raw/data.csv`. Trained files (`artifacts/processed`, `artifacts/models`) are not
included either: the training pipeline creates them in about a minute.

## Deploy as the course does

1. Train locally, then commit `mlops-project` **including** `artifacts/models/model.pkl` and
   `artifacts/processed/scaler.pkl` (the Docker image needs them; Jenkins never trains). Push it to GitHub repo 1.
2. Push `jenkins-shared-library` to GitHub repo 2.
3. Replace the placeholders `<your-github-user>` and `<your-dockerhub-user>` in `mlops-project/Jenkinsfile` and
   `mlops-project/k8s/deployment.yaml`.
4. On a GCP VM (e2-standard-4, Ubuntu 24.04, 150 GB): run the scripts in `server/` in this order:
   `vm-docker-install.sh`, `vm-docker-postinstall.sh`, `vm-minikube.sh`, `vm-kubectl.sh`, a firewall rule
   (`firewall-gcloud.sh` or the console), `jenkins-run.sh`, `jenkins-verify.sh`.
5. In Jenkins: plugins Docker, Docker Pipeline, Kubernetes; credentials `github-token`, `dockerhub-token`
   (Username with password) and `kubeconfig` (Secret file, see `kubeconfig-*.sh`); global library
   `jenkins-shared` (default version `main`); a Pipeline job "Pipeline script from SCM" on repo 1, branch `*/main`.
6. Build Now, then `deploy-check.sh` on the VM. Add the GitHub webhook `http://<VM_EXTERNAL_IP>:8080/github-webhook/`
   and tick "GitHub hook trigger for GITScm polling" for automatic builds.

No secret is stored in this folder. Tokens go only into Jenkins credentials. Delete the VM, the firewall rule and
the tokens when you are done (the VM bills against your GCP credit).
