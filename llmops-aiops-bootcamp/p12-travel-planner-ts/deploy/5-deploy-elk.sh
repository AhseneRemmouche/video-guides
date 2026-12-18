# Run on the GCP VM in a NEW SSH window, inside the cloned repository (lecture 211, in the video's order).
kubectl create namespace logging
kubectl get ns                              # default, kube-node-lease, kube-public, kube-system, logging

kubectl apply -f elasticsearch.yaml         # persistentvolumeclaim, deployment, service created
kubectl get pods -n logging                 # elasticsearch 1/1 Running
kubectl get pvc -n logging                  # elasticsearch-pvc  Bound  2Gi  RWO  standard
kubectl get pv                              # PVs are cluster-wide: no -n needed

kubectl apply -f kibana.yaml
kubectl get pods -n logging                 # ContainerCreating, then Running after 30-60 s
kubectl port-forward -n logging svc/kibana 5601:5601 --address 0.0.0.0
# Browser: http://<VM external IP>:5601  -> "Explore on my own". This window is now busy: open a third SSH window.

kubectl apply -f logstash.yaml              # configmap, deployment, service created
kubectl apply -f filebeat.yaml              # configmap, daemonset, 3 bindings, 3 roles, serviceaccount created
kubectl get all -n logging                  # every pod 1/1 Running; daemonset filebeat DESIRED 1 READY 1
# Kibana: Stack Management > Index Patterns > Create: name filebeat-*, timestamp field @timestamp
#         Analytics > Discover: the logs; filter on kubernetes.container.name
