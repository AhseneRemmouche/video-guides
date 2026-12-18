# Lecture 239 with gcloud instead of console clicks (Cloud Shell, or your computer with the Google Cloud CLI)
# Replace YOUR_PROJECT_ID. Every command creates something that can cost money: clean up at the end.
gcloud config set project YOUR_PROJECT_ID

# 1. the APIs the project really uses
gcloud services enable container.googleapis.com artifactregistry.googleapis.com compute.googleapis.com iam.googleapis.com

# 2. the cluster (Autopilot, the mode the console offers first) and the image repository, same region
gcloud container clusters create-auto llmops --region us-central1
gcloud artifacts repositories create llmops-repo --repository-format=docker --location=us-central1

# 3. a service account for CircleCI with two roles instead of five (least privilege)
gcloud iam service-accounts create circleci-deployer
SA=circleci-deployer@YOUR_PROJECT_ID.iam.gserviceaccount.com
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID --member="serviceAccount:$SA" --role=roles/artifactregistry.writer
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID --member="serviceAccount:$SA" --role=roles/container.developer

# 4. its JSON key, saved as gcp-key.json in the project folder (listed in .gitignore and .dockerignore)
gcloud iam service-accounts keys create gcp-key.json --iam-account="$SA"
