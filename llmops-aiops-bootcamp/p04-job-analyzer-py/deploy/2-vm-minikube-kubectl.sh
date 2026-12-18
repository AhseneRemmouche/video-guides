# Run on the GCP VM after Docker works without sudo.
# Minikube: Linux, x86-64, stable, binary download (minikube.sigs.k8s.io/docs/start)
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube && rm minikube-linux-amd64
minikube start                  # uses the Docker driver; takes a few minutes the first time

minikube status
minikube kubectl -- get nodes   # the course documentation has a typo here: "minikubr"
minikube kubectl -- cluster-info
docker ps                       # the "minikube" container is running

# kubectl itself, the snap way the course uses
sudo snap install kubectl --classic
kubectl version --client
