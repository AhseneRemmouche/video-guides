# Not in the video: the same idea as lecture 176, but only port 8501 and only your own IP address.
# Run in Cloud Shell (or anywhere the gcloud CLI is logged in). Find your IP at e.g. https://ifconfig.me
gcloud compute firewall-rules create allow-streamlit-8501 \
  --network=default --direction=INGRESS --action=ALLOW \
  --rules=tcp:8501 --source-ranges=YOUR.PUBLIC.IP.ADDRESS/32

# when you are done
gcloud compute firewall-rules delete allow-streamlit-8501
