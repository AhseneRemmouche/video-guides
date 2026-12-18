# Run on the GCP VM (Ubuntu 24.04), in the browser SSH window.
# Install Docker Engine. These are the commands from docs.docker.com ("Install Docker Engine on Ubuntu",
# apt repository method) at the time of writing; copy the current version from that page if it differs.
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Post-installation steps for Linux: use docker without sudo
sudo groupadd docker            # may say the group already exists: that is fine
sudo usermod -aG docker $USER
newgrp docker
docker run hello-world

# Start Docker on boot, then check
sudo systemctl enable docker.service
sudo systemctl enable containerd.service
systemctl status docker         # press q (or Ctrl+C) to leave
docker ps
docker ps -a
