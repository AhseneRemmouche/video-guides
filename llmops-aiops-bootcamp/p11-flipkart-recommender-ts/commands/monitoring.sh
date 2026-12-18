# Lecture 195, in a second SSH window, inside the repo
kubectl get ns
kubectl create namespace monitoring
kubectl get ns

kubectl apply -f prometheus/prometheus-configmap.yaml
kubectl apply -f prometheus/prometheus-deployment.yaml
kubectl apply -f grafana/grafana-deployment.yaml
kubectl get pods -n monitoring           # repeat until both are Running

# Prometheus UI on http://VM_EXTERNAL_IP:9090 (Status > Target health)
kubectl port-forward --address 0.0.0.0 svc/prometheus-service -n monitoring 9090:9090

# third SSH window: Grafana on http://VM_EXTERNAL_IP:3000 (admin / admin)
kubectl port-forward --address 0.0.0.0 svc/grafana-service -n monitoring 3000:3000
