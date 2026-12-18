docker exec -u root -it jenkins-dind bash
# now inside the container, as root:
apt update -y
apt install -y python3
python3 --version
ln -s /usr/bin/python3 /usr/bin/python
python --version
apt install -y python3-pip
exit
# back on your PC:
docker restart jenkins-dind
