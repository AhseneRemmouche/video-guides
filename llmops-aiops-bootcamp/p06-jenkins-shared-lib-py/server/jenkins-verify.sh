# Is the container running? Then read the log to find the initial admin password.
docker ps
docker logs jenkins

# After installing the Docker, Docker Pipeline and Kubernetes plugins:
docker restart jenkins
