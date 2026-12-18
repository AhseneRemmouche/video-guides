# Delete everything deploy.ps1 created. Usage: .\scripts\cleanup.ps1 [-Region us-east-1]
# Keeps going when something is already gone. GuardDuty is only disabled if deploy.ps1 enabled it.
param([string]$Region = "us-east-1")
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:AWS_DEFAULT_REGION = $Region
$env:AWS_PAGER = ""
function Invoke-AwsSoft {
  # Run one aws command; report a failure (e.g. "already deleted") and carry on.
  & aws @args
  if ($LASTEXITCODE -ne 0) { Write-Host "   (failed or already gone: aws $($args[0]) $($args[1]))" }
}
$Trail = "management-events"; $Topic = "project_topic"; $Role = "project_role"; $Policy = "project_policy"
$Function = "project_function"; $Rule = "project_rule"
$BasicPolicy = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
$AccountId = aws sts get-caller-identity --query Account --output text
$Bucket = "project-trail-$AccountId-$Region"
$state = @{ DETECTOR_CREATED = "no" }
if (Test-Path build\deployed.env) {
  Get-Content build\deployed.env | ForEach-Object { $k, $v = $_ -split "=", 2; if ($k) { $state[$k] = $v } }
}

Write-Host "== EventBridge rule"
Invoke-AwsSoft events remove-targets --rule $Rule --ids 1
Invoke-AwsSoft events delete-rule --name $Rule
Write-Host "== Lambda function and its logs"
Invoke-AwsSoft lambda delete-function --function-name $Function
Invoke-AwsSoft logs delete-log-group --log-group-name "/aws/lambda/$Function"
Write-Host "== IAM role"
Invoke-AwsSoft iam delete-role-policy --role-name $Role --policy-name $Policy
Invoke-AwsSoft iam detach-role-policy --role-name $Role --policy-arn $BasicPolicy
Invoke-AwsSoft iam delete-role --role-name $Role
Write-Host "== SNS topic (its subscriptions go with it)"
Invoke-AwsSoft sns delete-topic --topic-arn "arn:aws:sns:${Region}:${AccountId}:$Topic"
Write-Host "== CloudTrail trail and log bucket"
Invoke-AwsSoft cloudtrail stop-logging --name $Trail
Invoke-AwsSoft cloudtrail delete-trail --name $Trail
Invoke-AwsSoft s3 rm "s3://$Bucket" --recursive
Invoke-AwsSoft s3api delete-bucket --bucket $Bucket
if ($state["DETECTOR_CREATED"] -eq "yes") {
  Write-Host "== GuardDuty detector (created by deploy.ps1)"
  Invoke-AwsSoft guardduty delete-detector --detector-id $state["DETECTOR_ID"]
} else {
  Write-Host "== GuardDuty left on. To stop it: GuardDuty console > Settings > Disable, or"
  Write-Host '   aws guardduty delete-detector --detector-id (aws guardduty list-detectors --query "DetectorIds[0]" --output text)'
}
Write-Host "== Also delete the test IAM user's access key (IAM > Users > Security credentials)."
