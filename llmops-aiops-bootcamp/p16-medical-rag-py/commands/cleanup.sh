# AWS (console steps of lecture 272, as CLI commands; region us-east-1, names from the video)
SERVICE_ARN=$(aws apprunner list-services --region us-east-1 \
  --query "ServiceSummaryList[?ServiceName=='llmops-medical-service'].ServiceArn" --output text)
aws apprunner delete-service --service-arn "$SERVICE_ARN" --region us-east-1
aws ecr delete-repository --repository-name my-repo --force --region us-east-1   # --force also deletes the images
# IAM: delete the access key(s), detach the two policies, delete the user (console: IAM > Users)

# Your PC (Docker Desktop: Containers, Images, Volumes, Builds)
docker rm -f jenkins-dind
docker volume rm jenkins_home
docker image rm jenkins-dind my-repo:latest
docker builder prune -f

# Tokens: revoke the GitHub personal access token and the Hugging Face (or Groq) token you no longer need
