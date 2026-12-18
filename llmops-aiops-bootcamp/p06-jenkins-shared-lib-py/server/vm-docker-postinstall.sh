# docs.docker.com, "Post-installation steps for Linux": run Docker without sudo
sudo groupadd docker
sudo usermod -aG docker $USER
newgrp docker
docker run hello-world

# Start Docker and containerd automatically when the VM boots
sudo systemctl enable docker.service
sudo systemctl enable containerd.service

# Verify
systemctl status docker
docker ps
docker ps -a
