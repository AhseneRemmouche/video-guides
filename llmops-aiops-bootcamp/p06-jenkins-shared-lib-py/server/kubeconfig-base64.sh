# On the VM: print each certificate file as one long base64 line.
# Replace <your-vm-user> with your Linux user name on the VM (the part before @ in the prompt).
cat /home/<your-vm-user>/.minikube/ca.crt | base64 -w 0; echo
cat /home/<your-vm-user>/.minikube/profiles/minikube/client.crt | base64 -w 0; echo
cat /home/<your-vm-user>/.minikube/profiles/minikube/client.key | base64 -w 0; echo
