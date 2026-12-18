# On the VM, after the pipeline is green
kubectl get pods
kubectl get svc

# Make the app reachable from the internet while this command runs (Ctrl+C stops it)
kubectl port-forward deployment/flask-deployment 5000:5000 --address 0.0.0.0
# Then open http://<VM_EXTERNAL_IP>:5000
