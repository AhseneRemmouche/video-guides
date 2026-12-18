# Not in the video: the same idea as the console rule, but only for Jenkins (8080) and the app (5000),
# and only from your own IP address. Run it in Cloud Shell; replace <YOUR_PUBLIC_IP>.
gcloud compute firewall-rules create allow-jenkins-and-app \
  --network=default --direction=INGRESS --action=ALLOW \
  --rules=tcp:8080,tcp:5000 \
  --source-ranges=<YOUR_PUBLIC_IP>/32
