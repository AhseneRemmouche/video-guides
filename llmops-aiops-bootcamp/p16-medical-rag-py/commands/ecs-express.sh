# NOT in the video and NOT tested here: AWS's suggested replacement for App Runner (ECS Express Mode).
# From the AWS App Runner migration guide; you first need the two IAM roles it names.
aws ecs create-express-gateway-service \
    --execution-role-arn arn:aws:iam::123456789012:role/ecsTaskExecutionRole \
    --infrastructure-role-arn arn:aws:iam::123456789012:role/ecsInfrastructureRoleForExpressServices \
    --primary-container '{
        "image": "123456789012.dkr.ecr.us-east-1.amazonaws.com/my-repo:latest",
        "containerPort": 5000
    }' \
    --service-name "llmops-medical-service" \
    --health-check-path "/" \
    --scaling-target '{"minTaskCount":1,"maxTaskCount":1}'
