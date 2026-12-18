# End of lecture 195 + what the video leaves behind
# 1) delete the VM (Compute Engine > VM instances > More actions > Delete), or:
gcloud compute instances delete VM_NAME --zone=YOUR_ZONE
# 2) the firewall rule is NOT deleted with the VM:
gcloud compute firewall-rules delete allow-all
# 3) on astra.datastax.com: terminate the flipkart database (or keep it; free databases hibernate when idle)
# 4) revoke the Groq key, the Hugging Face token and the GitHub personal access token you made for this project
