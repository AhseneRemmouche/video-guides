# Lecture 177, VM terminal 1, inside the cloned project folder
eval $(minikube docker-env)            # this terminal's docker now talks to Minikube's Docker
docker build -t llmops-app:latest .    # 5-8 minutes; the image is about 6.7 GB
docker images

# the two keys become a Kubernetes Secret (type your own values; see the safer variant below)
kubectl create secret generic llmops-secrets \
  --from-literal=GROQ_API_KEY="your-groq-api-key" \
  --from-literal=HUGGINGFACEHUB_API_TOKEN="your-hugging-face-token"

kubectl apply -f llmops-k8s.yaml       # deployment.apps/llmops-app created, service/llmops-service created
kubectl get pods                       # wait for 1/1 Running

minikube tunnel                        # keeps this terminal busy
