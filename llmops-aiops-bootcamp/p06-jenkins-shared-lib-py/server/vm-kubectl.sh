# kubernetes.io "Install kubectl on Linux", section "Install using other package management" (snap)
sudo snap install kubectl --classic
kubectl version --client

# kubectl reads ~/.kube/config, which minikube start wrote, so this works too:
kubectl get nodes
