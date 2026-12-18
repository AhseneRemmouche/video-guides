# Lecture 174: Minikube (minikube.sigs.k8s.io: Linux, x86-64, Stable, Binary download)
curl -LO https://github.com/kubernetes/minikube/releases/latest/download/minikube-linux-amd64
sudo install minikube-linux-amd64 /usr/local/bin/minikube && rm minikube-linux-amd64
minikube start                # uses the Docker driver, which is why Docker comes first
