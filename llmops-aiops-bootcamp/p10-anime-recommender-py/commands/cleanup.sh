# Lecture 179 deletes the VM. Before that (or instead, if you want to keep the VM) you can undo the steps:
helm uninstall grafana-k8s-monitoring -n monitoring
kubectl delete -f llmops-k8s.yaml
kubectl delete secret llmops-secrets
minikube delete

# then, in the Cloud console: delete the VM instance and the firewall rule.
# Also revoke what you created: the Groq API key, the Hugging Face token,
# the Grafana Cloud access token and the GitHub personal access token.
