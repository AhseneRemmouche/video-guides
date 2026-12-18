# Test the deployed pipeline. Usage: .\scripts\test-pipeline.ps1 [-Region us-east-1] [-FindingTypes "Trojan:EC2/BlackholeTraffic","Recon:EC2/Portscan"]
# A: invoke the Lambda directly with tests\sample-event.json (alert in seconds)
# B: ask GuardDuty for sample findings (full path GuardDuty -> EventBridge -> Lambda -> SNS, can take minutes)
param(
  [string]$Region = "us-east-1",
  [string[]]$FindingTypes = @("Trojan:EC2/BlackholeTraffic")
)
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:AWS_DEFAULT_REGION = $Region
$env:AWS_PAGER = ""
function Invoke-Aws {
  $out = & aws @args
  if ($LASTEXITCODE -ne 0) { throw "aws $($args -join ' ') failed (exit code $LASTEXITCODE)" }
  return $out
}
New-Item -ItemType Directory -Force build | Out-Null

Write-Host "== A. Invoke project_function with a sample event"
Invoke-Aws lambda invoke --function-name project_function --cli-binary-format raw-in-base64-out `
  --payload fileb://tests/sample-event.json build/response.json
Get-Content build\response.json

Write-Host "== B. GuardDuty sample findings: $($FindingTypes -join ', ')"
$DetectorId = Invoke-Aws guardduty list-detectors --query "DetectorIds[0]" --output text
if (-not $DetectorId -or $DetectorId -eq "None") { throw "GuardDuty is not enabled in $Region (no detector). Run deploy.ps1 first." }
Invoke-Aws guardduty create-sample-findings --detector-id $DetectorId --finding-types @FindingTypes
Write-Host "== Check your inbox (can take from seconds to about 20 minutes)."
