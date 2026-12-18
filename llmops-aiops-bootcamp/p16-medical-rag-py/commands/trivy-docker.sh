# Scan a local image with Trivy without installing it (Trivy runs in its own container)
docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  aquasec/trivy:latest image --severity HIGH,CRITICAL rag-medical-chatbot:latest
