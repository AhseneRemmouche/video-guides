# RUN-NOTES (what was verified, 2026-12-15)

Code source: section resource zip "13 - Tour of the Finished App and Its Design.zip" = GitHub
data-guru0/Terraform-AWS-Rekognition-Bedrock-Project commit 651bea9 (byte-identical apart from CRLF).
Only change in course files: index.html line 545 (presenter's live API URL -> placeholder) and the four
"runs today" lines in terraform/main.tf.

Verified
- `uv sync` + `uv run python tests/run_lambda.py`: Python 3.14.9, boto3 1.45.1, 6 cases pass
  (output in tests/run_output.txt). Stubber also checks the exact DetectLabels and InvokeModel parameters.
- `uv run python dev_server.py --fake`: GET / serves the page with API_ENDPOINT rewritten to /analyze;
  POST /analyze returns the fake labels and sentence; POST {} returns 400.
- Terraform 1.14 (hashicorp/terraform Docker image; the Windows binary could not talk to its provider
  plugins on this machine because of local TLS interception): `terraform fmt -check` and
  `terraform validate` pass with hashicorp/aws 6.75.0, archive 2.8.1, random 3.9.1.
- The course's original main.tf (provider ~> 5.0 -> 5.100.0, runtime python3.9) also validates, but
  with python3.14 on provider 5.100.0 validate fails: "expected runtime to be one of [... python3.13
  nodejs22.x], got python3.14". Hence ~> 6.0.
- AWS docs (2026-12-15): python3.9 no longer in Lambda's supported runtimes; Mistral Small 24.02 not on
  Bedrock's legacy/EOL list; Bedrock enables most serverless models on first invoke.

Not verified (needs an AWS account / costs money)
- terraform plan/apply/destroy, real Rekognition and Bedrock calls, the browser test on the S3 website,
  the frontend.tf upload. `dev_server.py` without --fake calls real AWS with your configured user.
