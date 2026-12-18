# When you are done. Stop the port-forwards with Ctrl+C first.
kubectl delete -f filebeat.yaml -f logstash.yaml -f kibana.yaml -f elasticsearch.yaml
kubectl delete namespace logging
kubectl delete -f k8s-deployment.yaml
kubectl delete secret llmops-secrets
minikube delete                             # removes the cluster
# Then DELETE the VM in the Google Cloud console (Compute Engine > VM instances), as the presenter does:
# a stopped VM still bills for its disk. Delete the firewall rule and revoke the GitHub token too.
