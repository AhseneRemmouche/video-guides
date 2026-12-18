# Not in the video: the same rule from Cloud Shell, but only for the three ports and only for your IP.
# Find your IP at e.g. https://ifconfig.me and put it instead of 203.0.113.7
gcloud compute firewall-rules create allow-p11-ports \
  --network=default --direction=INGRESS --action=ALLOW \
  --rules=tcp:5000,tcp:9090,tcp:3000 \
  --source-ranges=203.0.113.7/32
# the course's rule (lecture 193) is equivalent to: --rules=all --source-ranges=0.0.0.0/0
