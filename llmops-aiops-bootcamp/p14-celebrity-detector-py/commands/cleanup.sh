# Lecture 241: clean up (console clicks in the video; the same with gcloud)
gcloud container clusters delete llmops --region us-central1
gcloud artifacts repositories delete llmops-repo --location us-central1
# optional in the video, recommended: remove the key and the service account
gcloud iam service-accounts keys list --iam-account SA_NAME@YOUR_PROJECT_ID.iam.gserviceaccount.com
gcloud iam service-accounts delete SA_NAME@YOUR_PROJECT_ID.iam.gserviceaccount.com
