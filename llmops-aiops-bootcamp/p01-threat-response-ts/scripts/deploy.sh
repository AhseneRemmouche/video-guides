#!/usr/bin/env bash
# Deploy the whole threat-response pipeline with the AWS CLI (TypeScript Lambda, nodejs22.x).
# Usage (from the project folder):  ./scripts/deploy.sh you@example.com [region]
# Needs: AWS CLI v2 configured (aws configure), Node.js 22+ and npm (run npm install once). Creates real AWS resources: run cleanup.sh when done.
set -euo pipefail
cd "$(dirname "$0")/.."

EMAIL="${1:?usage: ./scripts/deploy.sh you@example.com [region]}"
REGION="${2:-us-east-1}"
export AWS_DEFAULT_REGION="$REGION"
export AWS_PAGER=""                      # never stop and wait in a pager
export MSYS_NO_PATHCONV=1                # Git Bash on Windows: keep /aws/... paths as they are

TRAIL=management-events                  # the names used in the video (examples)
TOPIC=project_topic
ROLE=project_role
POLICY=project_policy
FUNCTION=project_function
RULE=project_rule
BASIC_POLICY=arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole

ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
BUCKET="project-trail-$ACCOUNT_ID-$REGION"
mkdir -p build
echo "== Account $ACCOUNT_ID, region $REGION"

echo "== 1. CloudTrail: bucket, bucket policy, trail"
if [ "$REGION" = "us-east-1" ]; then
  aws s3api create-bucket --bucket "$BUCKET"
else
  aws s3api create-bucket --bucket "$BUCKET" --create-bucket-configuration "LocationConstraint=$REGION"
fi
sed -e "s/BUCKET_NAME/$BUCKET/g" -e "s/ACCOUNT_ID/$ACCOUNT_ID/g" \
    -e "s/REGION/$REGION/g" -e "s/TRAIL_NAME/$TRAIL/g" \
    infra/bucket-policy.json > build/bucket-policy.json
aws s3api put-bucket-policy --bucket "$BUCKET" --policy file://build/bucket-policy.json
aws cloudtrail create-trail --name "$TRAIL" --s3-bucket-name "$BUCKET" --is-multi-region-trail
aws cloudtrail start-logging --name "$TRAIL"

echo "== 2. GuardDuty: reuse the region's detector or create one"
DETECTOR_CREATED=no
DETECTOR_ID=$(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)
if [ -z "$DETECTOR_ID" ] || [ "$DETECTOR_ID" = "None" ]; then
  DETECTOR_ID=$(aws guardduty create-detector --enable --query DetectorId --output text)
  DETECTOR_CREATED=yes
fi

echo "== 3. SNS: topic and e-mail subscription"
TOPIC_ARN=$(aws sns create-topic --name "$TOPIC" --query TopicArn --output text)
aws sns subscribe --topic-arn "$TOPIC_ARN" --protocol email --notification-endpoint "$EMAIL"

echo "== 4. IAM: role for Lambda, managed policy (logs), inline policy (sns:Publish)"
ROLE_ARN=$(aws iam create-role --role-name "$ROLE" \
  --assume-role-policy-document file://infra/trust-policy.json \
  --query Role.Arn --output text)
aws iam attach-role-policy --role-name "$ROLE" --policy-arn "$BASIC_POLICY"
sed "s|arn:aws:sns:your-region:your-account-id:your-topic-name|$TOPIC_ARN|" \
  infra/inline-policy.json > build/inline-policy.json
aws iam put-role-policy --role-name "$ROLE" --policy-name "$POLICY" \
  --policy-document file://build/inline-policy.json
echo "   waiting 10 s so the new role is visible to Lambda"
sleep 10

echo "== 5. Lambda: bundle the code, zip it and create the function"
npm run build
rm -f build/function.zip
if command -v zip >/dev/null 2>&1; then
  (cd dist && zip -q ../build/function.zip index.mjs)
else
  python3 -m zipfile -c build/function.zip dist/index.mjs 2>/dev/null || python -m zipfile -c build/function.zip dist/index.mjs
fi
FUNCTION_ARN=$(aws lambda create-function --function-name "$FUNCTION" \
  --runtime nodejs22.x --architectures x86_64 \
  --handler index.handler --role "$ROLE_ARN" \
  --zip-file fileb://build/function.zip \
  --environment "Variables={SNS_TOPIC_ARN=$TOPIC_ARN}" \
  --query FunctionArn --output text)
aws lambda wait function-active-v2 --function-name "$FUNCTION"

echo "== 6. EventBridge: rule, permission to invoke Lambda, target"
RULE_ARN=$(aws events put-rule --name "$RULE" \
  --event-pattern file://infra/event-pattern.json --state ENABLED \
  --query RuleArn --output text)
aws lambda add-permission --function-name "$FUNCTION" --statement-id eventbridge-invoke \
  --action lambda:InvokeFunction --principal events.amazonaws.com --source-arn "$RULE_ARN"
aws events put-targets --rule "$RULE" --targets "Id=1,Arn=$FUNCTION_ARN"

cat > build/deployed.env <<OUT
ACCOUNT_ID=$ACCOUNT_ID
REGION=$REGION
BUCKET=$BUCKET
TOPIC_ARN=$TOPIC_ARN
DETECTOR_ID=$DETECTOR_ID
DETECTOR_CREATED=$DETECTOR_CREATED
OUT
echo "== Done. Confirm the subscription e-mail sent to $EMAIL, then run ./scripts/test-pipeline.sh"
