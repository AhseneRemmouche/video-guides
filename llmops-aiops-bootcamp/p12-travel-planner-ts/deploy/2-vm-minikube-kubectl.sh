# Run on the GCP VM after Docker works without sudo (lecture 207).
# Minikube: Linux, x86-64, stable, binary download (minikube.sigs.k8s.io/docs/start)
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube && rm minikube-linux-amd64
minikube start                  # uses the Docker driver; a few minutes the first time

# kubectl, the snap way the course uses (Ubuntu has snap built in)
sudo snap install kubectl --classic
kubectl version --client

minikube status                 # host, kubelet, apiserver: Running
kubectl get nodes               # one node called minikube, Ready
kubectl cluster-info
docker ps                       # the "minikube" container is running
