docker exec -u root -it jenkins-dind bash
# inside the container, as root:
chown root:docker /var/run/docker.sock
chmod 660 /var/run/docker.sock
getent group docker
usermod -aG docker jenkins     # skip if the jenkins user is already listed above
exit
# back on your PC:
docker restart jenkins-dind
