# Run on the GCP VM, inside the cloned repository.
eval $(minikube docker-env)                 # this terminal's docker now talks to Minikube's Docker
docker build -t job-analyzer-ts:latest .      # the same name as image: in k8s-deployment.yaml
docker images                               # job-analyzer-ts is listed
kubectl apply -f k8s-deployment.yaml
kubectl get pods                            # wait for Running
kubectl port-forward svc/streamlit-service 8501:80 --address 0.0.0.0
# Browser: http://<VM external IP>:8501   (this terminal stays busy; open a new SSH window for the next steps)
