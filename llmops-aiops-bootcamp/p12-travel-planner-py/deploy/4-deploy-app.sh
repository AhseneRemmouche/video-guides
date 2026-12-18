# Run on the GCP VM, inside the cloned repository (lecture 210).
eval $(minikube docker-env)                 # this terminal's docker CLI now talks to Minikube's Docker daemon
docker build -t streamlit-app:latest .      # same name as image: in k8s-deployment.yaml
docker images                               # streamlit-app, about 1 GB

# The Deployment reads its environment from the Secret llmops-secrets, so create it FIRST.
# Paste your key between the quotes. A space before the command keeps it out of bash history.
 kubectl create secret generic llmops-secrets --from-literal=GROQ_API_KEY="paste-your-groq-key-here"
# For Claude instead of Groq (the guide's variant):
#  kubectl create secret generic llmops-secrets --from-literal=LLM_PROVIDER=claude --from-literal=ANTHROPIC_API_KEY="..."

kubectl apply -f k8s-deployment.yaml        # deployment.apps/streamlit-app created, service/streamlit-service created
kubectl get pods                            # wait for 1/1 Running
kubectl port-forward svc/streamlit-service 8501:80 --address 0.0.0.0
# Browser: http://<VM external IP>:8501   (this terminal stays busy; open a new SSH window for the next steps)
