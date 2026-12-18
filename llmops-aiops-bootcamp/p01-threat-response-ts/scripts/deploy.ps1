# Deploy the whole threat-response pipeline with the AWS CLI (TypeScript Lambda, nodejs22.x), Windows PowerShell.
# Usage (from the project folder):  .\scripts\deploy.ps1 -Email you@example.com [-Region us-east-1]
# Needs: AWS CLI v2 configured (aws configure), Node.js 22+ and npm (run npm install once). Creates real AWS resources: run cleanup.ps1 when done.
param(
  [Parameter(Mandatory = $true)][string]$Email,
  [string]$Region = "us-east-1"
)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:AWS_DEFAULT_REGION = $Region
$env:AWS_PAGER = ""                       # never stop and wait in a pager

function Invoke-Aws {
  # Run one aws command; stop the script if it fails (PowerShell does not do that for .exe files).
  $out = & aws @args
  if ($LASTEXITCODE -ne 0) { throw "aws $($args -join ' ') failed (exit code $LASTEXITCODE)" }
  return $out
}
function Write-Utf8File($Path, $Text) {
  # aws reads file:// documents; write them without a byte-order mark
  [IO.File]::WriteAllText((Join-Path $PWD.Path $Path), $Text)
}

$Trail = "management-events"              # the names used in the video (examples)
$Topic = "project_topic"
$Role = "project_role"
$Policy = "project_policy"
$Function = "project_function"
$Rule = "project_rule"
$BasicPolicy = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"

$AccountId = Invoke-Aws sts get-caller-identity --query Account --output text
$Bucket = "project-trail-$AccountId-$Region"
New-Item -ItemType Directory -Force build | Out-Null
Write-Host "== Account $AccountId, region $Region"

Write-Host "== 1. CloudTrail: bucket, bucket policy, trail"
if ($Region -eq "us-east-1") {
  Invoke-Aws s3api create-bucket --bucket $Bucket
} else {
  Invoke-Aws s3api create-bucket --bucket $Bucket --create-bucket-configuration "LocationConstraint=$Region"
}
$bp = (Get-Content infra\bucket-policy.json -Raw).Replace("BUCKET_NAME", $Bucket).Replace("ACCOUNT_ID", $AccountId).Replace("REGION", $Region).Replace("TRAIL_NAME", $Trail)
Write-Utf8File "build\bucket-policy.json" $bp
Invoke-Aws s3api put-bucket-policy --bucket $Bucket --policy file://build/bucket-policy.json
Invoke-Aws cloudtrail create-trail --name $Trail --s3-bucket-name $Bucket --is-multi-region-trail
Invoke-Aws cloudtrail start-logging --name $Trail

Write-Host "== 2. GuardDuty: reuse the region's detector or create one"
$DetectorCreated = "no"
$DetectorId = Invoke-Aws guardduty list-detectors --query "DetectorIds[0]" --output text
if (-not $DetectorId -or $DetectorId -eq "None") {
  $DetectorId = Invoke-Aws guardduty create-detector --enable --query DetectorId --output text
  $DetectorCreated = "yes"
}

Write-Host "== 3. SNS: topic and e-mail subscription"
$TopicArn = Invoke-Aws sns create-topic --name $Topic --query TopicArn --output text
Invoke-Aws sns subscribe --topic-arn $TopicArn --protocol email --notification-endpoint $Email

Write-Host "== 4. IAM: role for Lambda, managed policy (logs), inline policy (sns:Publish)"
$RoleArn = Invoke-Aws iam create-role --role-name $Role --assume-role-policy-document file://infra/trust-policy.json --query Role.Arn --output text
Invoke-Aws iam attach-role-policy --role-name $Role --policy-arn $BasicPolicy
$ip = (Get-Content infra\inline-policy.json -Raw).Replace("arn:aws:sns:your-region:your-account-id:your-topic-name", $TopicArn)
Write-Utf8File "build\inline-policy.json" $ip
Invoke-Aws iam put-role-policy --role-name $Role --policy-name $Policy --policy-document file://build/inline-policy.json
Write-Host "   waiting 10 s so the new role is visible to Lambda"
Start-Sleep -Seconds 10

Write-Host "== 5. Lambda: bundle the code, zip it and create the function"
$ErrorActionPreference = "Continue"       # npm writes notices to stderr; judge it by its exit code instead
npm run build
$ErrorActionPreference = "Stop"
if ($LASTEXITCODE -ne 0) { throw "npm run build failed" }
Compress-Archive -Path dist\index.mjs -DestinationPath build\function.zip -Force
$FunctionArn = Invoke-Aws lambda create-function --function-name $Function `
  --runtime nodejs22.x --architectures x86_64 `
  --handler index.handler --role $RoleArn `
  --zip-file fileb://build/function.zip `
  --environment "Variables={SNS_TOPIC_ARN=$TopicArn}" `
  --query FunctionArn --output text
Invoke-Aws lambda wait function-active-v2 --function-name $Function

Write-Host "== 6. EventBridge: rule, permission to invoke Lambda, target"
$RuleArn = Invoke-Aws events put-rule --name $Rule --event-pattern file://infra/event-pattern.json --state ENABLED --query RuleArn --output text
Invoke-Aws lambda add-permission --function-name $Function --statement-id eventbridge-invoke `
  --action lambda:InvokeFunction --principal events.amazonaws.com --source-arn $RuleArn
Invoke-Aws events put-targets --rule $Rule --targets "Id=1,Arn=$FunctionArn"

$state = "ACCOUNT_ID=$AccountId`nREGION=$Region`nBUCKET=$Bucket`nTOPIC_ARN=$TopicArn`nDETECTOR_ID=$DetectorId`nDETECTOR_CREATED=$DetectorCreated`n"
Write-Utf8File "build\deployed.env" $state
Write-Host "== Done. Confirm the subscription e-mail sent to $Email, then run .\scripts\test-pipeline.ps1"
