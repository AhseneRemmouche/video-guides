# Not in the video: build the same Secret from a .env file, so no key is typed on the command line
# (copy .env to the VM with: gcloud compute scp .env VM_NAME:~/YOUR_REPO/ --zone=YOUR_ZONE)
kubectl create secret generic llmops-secrets --from-env-file=.env
kubectl get secret llmops-secrets -o jsonpath='{.data}' | tr ',' '\n' | cut -d: -f1   # names only
