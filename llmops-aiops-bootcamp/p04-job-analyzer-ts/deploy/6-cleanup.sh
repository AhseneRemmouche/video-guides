# When you are done (not shown in the video). Stop the port-forwards with Ctrl+C first.
kubectl delete -f kibana.yaml -f elasticsearch.yaml -f logstash.yaml -f filebeat.yaml
kubectl delete namespace logging
kubectl delete -f k8s-deployment.yaml
minikube stop                               # or: minikube delete (removes the cluster)
# Then STOP or DELETE the VM in the Google Cloud console (Compute Engine > VM instances):
# a stopped VM still bills for its 150 GB disk; a deleted VM bills nothing.
# Also delete the firewall rule that allows all traffic, and revoke the GitHub token if you no longer need it.
