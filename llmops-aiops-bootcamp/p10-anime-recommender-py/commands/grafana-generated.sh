# Lecture 178: the SHAPE of the command Grafana Cloud generates (yours contains your real URLs and token)
helm repo add grafana https://grafana.github.io/helm-charts &&
  helm repo update &&
  helm upgrade --install --atomic --timeout 300s grafana-k8s-monitoring grafana/k8s-monitoring \
    --namespace "monitoring" --create-namespace --values - <<'EOF'
cluster:
  name: minikube
  ... (many lines with your stack's URLs, user IDs and the access token) ...
EOF
