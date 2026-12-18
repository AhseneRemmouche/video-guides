# Lecture 177, VM terminal 2 (a second SSH window)
kubectl get svc                        # llmops-service, TYPE LoadBalancer
kubectl port-forward svc/llmops-service 8501:80 --address 0.0.0.0
# keep it running; open http://VM-EXTERNAL-IP:8501 in your browser
