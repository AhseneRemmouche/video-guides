# Lecture 241, in Cloud Shell (cluster > Connect > Run in Cloud Shell)
gcloud container clusters get-credentials llmops --region us-central1 --project YOUR_PROJECT_ID

# the Kubernetes secret the Deployment reads GROQ_API_KEY from
kubectl create secret generic llmops-secrets \
  --from-literal=GROQ_API_KEY="your_actual_groq_api_key"

# check what happens next
kubectl get pods
kubectl get service llmops-service     # EXTERNAL-IP = the address to open in the browser
