#!/usr/bin/env bash
# Test the deployed pipeline. Usage: ./scripts/test-pipeline.sh [region] [finding-type ...]
# A: invoke the Lambda directly with tests/sample-event.json (alert in seconds)
# B: ask GuardDuty for sample findings (full path GuardDuty -> EventBridge -> Lambda -> SNS, can take minutes)
set -euo pipefail
cd "$(dirname "$0")/.."
REGION="${1:-us-east-1}"
shift || true
TYPES=("$@")
[ ${#TYPES[@]} -eq 0 ] && TYPES=("Trojan:EC2/BlackholeTraffic")
export AWS_DEFAULT_REGION="$REGION"
export AWS_PAGER=""
export MSYS_NO_PATHCONV=1                # Git Bash on Windows: keep /aws/... paths as they are
mkdir -p build

echo "== A. Invoke project_function with a sample event"
aws lambda invoke --function-name project_function \
  --cli-binary-format raw-in-base64-out \
  --payload fileb://tests/sample-event.json build/response.json
cat build/response.json; echo

echo "== B. GuardDuty sample findings: ${TYPES[*]}"
DETECTOR_ID=$(aws guardduty list-detectors --query 'DetectorIds[0]' --output text)
if [ -z "$DETECTOR_ID" ] || [ "$DETECTOR_ID" = "None" ]; then
  echo "GuardDuty is not enabled in $REGION (no detector). Run deploy.sh first." >&2; exit 1
fi
aws guardduty create-sample-findings --detector-id "$DETECTOR_ID" --finding-types "${TYPES[@]}"
echo "== Check your inbox (can take from seconds to about 20 minutes)."
