# Lecture 194, on the VM, inside the cloned repo
eval $(minikube docker-env)              # point docker at Minikube's engine
docker build -t flask-app:latest .       # same name as image: in flask-deployment.yaml
docker images

kubectl create secret generic llmops-secrets \
  --from-literal=GROQ_API_KEY="your-groq-api-key" \
  --from-literal=ASTRA_DB_APPLICATION_TOKEN="your-astra-application-token" \
  --from-literal=ASTRA_DB_KEYSPACE="default_keyspace" \
  --from-literal=ASTRA_DB_API_ENDPOINT="https://your-database-id-your-region.apps.astra.datastax.com" \
  --from-literal=HF_TOKEN="your-hugging-face-token" \
  --from-literal=HUGGINGFACEHUB_API_TOKEN="your-hugging-face-token"

kubectl apply -f flask-deployment.yaml
kubectl get pods

# keeps this terminal busy; open a new SSH window for the next steps
kubectl port-forward svc/flask-service 5000:80 --address 0.0.0.0
# browser: http://VM_EXTERNAL_IP:5000
