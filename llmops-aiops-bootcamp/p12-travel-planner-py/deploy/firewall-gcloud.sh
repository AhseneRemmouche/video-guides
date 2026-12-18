# Not in the video: the same idea as the console rule of lecture 209, but only the two ports this project needs
# (8501 app, 5601 Kibana) and only from your own IP address. Run in Cloud Shell; replace <YOUR_PUBLIC_IP>.
gcloud compute firewall-rules create allow-travel-planner \
  --network=default --direction=INGRESS --action=ALLOW \
  --rules=tcp:8501,tcp:5601 \
  --source-ranges=<YOUR_PUBLIC_IP>/32
