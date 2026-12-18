# Lecture 178: save the YAML part as values.yaml, then run the first part with --values values.yaml
vi values.yaml                 # paste, press Esc, type :wq! and Enter

helm repo add grafana https://grafana.github.io/helm-charts &&
  helm repo update &&
  helm upgrade --install --atomic --timeout 300s grafana-k8s-monitoring grafana/k8s-monitoring \
    --namespace "monitoring" --create-namespace --values values.yaml
# ... STATUS: deployed, REVISION: 1

kubectl get pods -n monitoring   # all Running after 2-5 minutes
