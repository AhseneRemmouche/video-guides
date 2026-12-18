#!/usr/bin/env bash
# Delete everything deploy.sh created. Usage: ./scripts/cleanup.sh [region]
# Keeps going when something is already gone. GuardDuty is only disabled if deploy.sh enabled it.
set -uo pipefail
cd "$(dirname "$0")/.."
REGION="${1:-us-east-1}"
export AWS_DEFAULT_REGION="$REGION"
export AWS_PAGER=""
export MSYS_NO_PATHCONV=1                # Git Bash on Windows: keep /aws/... paths as they are
TRAIL=management-events; TOPIC=project_topic; ROLE=project_role; POLICY=project_policy
FUNCTION=project_function; RULE=project_rule
BASIC_POLICY=arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
BUCKET="project-trail-$ACCOUNT_ID-$REGION"
DETECTOR_CREATED=no
[ -f build/deployed.env ] && . build/deployed.env

echo "== EventBridge rule";  aws events remove-targets --rule "$RULE" --ids 1
aws events delete-rule --name "$RULE"
echo "== Lambda function and its logs"
aws lambda delete-function --function-name "$FUNCTION"
aws logs delete-log-group --log-group-name "/aws/lambda/$FUNCTION"
echo "== IAM role"
aws iam delete-role-policy --role-name "$ROLE" --policy-name "$POLICY"
aws iam detach-role-policy --role-name "$ROLE" --policy-arn "$BASIC_POLICY"
aws iam delete-role --role-name "$ROLE"
echo "== SNS topic (its subscriptions go with it)"
aws sns delete-topic --topic-arn "arn:aws:sns:$REGION:$ACCOUNT_ID:$TOPIC"
echo "== CloudTrail trail and log bucket"
aws cloudtrail stop-logging --name "$TRAIL"
aws cloudtrail delete-trail --name "$TRAIL"
aws s3 rm "s3://$BUCKET" --recursive
aws s3api delete-bucket --bucket "$BUCKET"
if [ "$DETECTOR_CREATED" = "yes" ]; then
  echo "== GuardDuty detector (created by deploy.sh)"
  aws guardduty delete-detector --detector-id "$DETECTOR_ID"
else
  echo "== GuardDuty left on. To stop it: GuardDuty console > Settings > Disable, or"
  echo "   aws guardduty delete-detector --detector-id \$(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)"
fi
echo "== Also delete the test IAM user's access key (IAM > Users > Security credentials)."
