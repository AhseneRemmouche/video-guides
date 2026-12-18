# Lecture 174: "Linux post-installation steps" - use docker without sudo
sudo groupadd docker          # may say the group already exists: fine
sudo usermod -aG docker $USER
newgrp docker
docker run hello-world        # now works without sudo

# "Configure Docker to start on boot with systemd"
sudo systemctl enable docker.service
sudo systemctl enable containerd.service

# check
docker version
systemctl status docker       # active (running); press q to leave
