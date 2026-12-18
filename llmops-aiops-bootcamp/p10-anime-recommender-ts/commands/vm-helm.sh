# Lecture 178, VM terminal 3: a namespace for monitoring, then Helm ("From Script" on helm.sh)
kubectl get ns
kubectl create ns monitoring
kubectl get ns

curl -fsSL -o get_helm.sh https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3
chmod 700 get_helm.sh
./get_helm.sh
helm version
