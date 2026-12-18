# Run on the GCP VM in a second SSH window, inside the cloned repository.
kubectl create namespace logging
kubectl apply -f filebeat.yaml
kubectl get all -n logging                  # filebeat DaemonSet: 1 desired, 1 ready
kubectl apply -f logstash.yaml
kubectl get pods -n logging                 # wait until logstash is Running
kubectl apply -f elasticsearch.yaml
kubectl get pods -n logging
kubectl get pvc -n logging                  # elasticsearch-pvc: Bound, 2Gi, RWO, standard
kubectl apply -f kibana.yaml
kubectl get pods -n logging                 # Kibana can take a few minutes
kubectl port-forward -n logging svc/kibana 5601:5601 --address 0.0.0.0
# Browser: http://<VM external IP>:5601
