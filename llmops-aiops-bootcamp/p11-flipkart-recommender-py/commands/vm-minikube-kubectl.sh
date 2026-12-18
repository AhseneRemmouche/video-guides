# Lecture 191, on the VM. From minikube.sigs.k8s.io/docs/start (Linux, x86-64, stable, binary download)
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube && rm minikube-linux-amd64
minikube start
# kubectl, the snap shortcut the presenter uses
sudo snap install kubectl --classic
kubectl version --client
# checks from the course documentation
minikube status
kubectl get nodes
kubectl cluster-info
docker ps
