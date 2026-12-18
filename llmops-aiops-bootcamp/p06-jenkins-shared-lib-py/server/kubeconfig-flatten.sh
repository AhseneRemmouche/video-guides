# Shortcut (not in the video): kubectl can embed the three files for you.
# --minify keeps only the current context (minikube), --flatten replaces file paths with *-data fields.
kubectl config view --flatten --minify > ~/jenkins-kubeconfig
# Copy it to your laptop from the browser SSH window (gear icon > Download file), path: jenkins-kubeconfig
