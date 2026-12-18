# minikube.sigs.k8s.io/docs/start: Linux, x86-64, Stable, Binary download
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube && rm minikube-linux-amd64

# Start a one-node Kubernetes cluster (it runs as a Docker container)
minikube start

# Verify
minikube status
minikube kubectl -- get nodes
minikube kubectl -- cluster-info
docker ps
