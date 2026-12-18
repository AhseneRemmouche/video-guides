# RUN-NOTES (Python + uv) — what was verified, 2026-12-15

Machine: Windows 11, uv 0.11.7, Python 3.14.9 (installed by uv), boto3/botocore 1.45.1.

## Local test (run)

    uv sync
    uv run python tests/run_lambda.py src/lambda_function.py

Result: 6 cases, output saved as `tests/expected-output.txt`. `src/lambda_function.py` is the course's file,
unchanged (from the course's DOCUMENTATION.md, lecture 11). SNS is stubbed with botocore's Stubber: no AWS call.

Finding while verifying: printing the alert (it contains an emoji) into a file or pipe on Windows raised
`UnicodeEncodeError: 'charmap' codec can't encode character` -> `tests/run_lambda.py` line 8 reconfigures stdout to UTF-8.

Edge cases the test documents: score 9.5 is labelled HIGH (no CRITICAL level in the code); a time without
milliseconds is printed raw; IAM findings print N/A for every instance field; a missing SNS_TOPIC_ARN returns
statusCode 500 instead of raising (no Lambda retry, error only in CloudWatch Logs).

## Zip

`uv run python -m zipfile -c build/function.zip src/lambda_function.py` stores `lambda_function.py` at the zip's
root (checked by listing the zip), as handler `lambda_function.lambda_handler` requires.

## Deploy scripts (not run against AWS)

No AWS resources were created. Every `aws` call in `scripts/deploy`, `scripts/test-pipeline` and `scripts/cleanup`
(both the `.sh` and the `.ps1` versions) was dry-run against a fake `aws` program that checks each call against
botocore 1.45.1's service models (the data the AWS CLI is generated from): service, operation or waiter name, every
option name, allowed enum values (for example `python3.14`, `nodejs22.x`, `x86_64`, `ENABLED`), required parameters,
that every `file://` document exists, is valid JSON, has no UTF-8 BOM and no placeholder left, and what is inside the
`fileb://` zip. CLI-only options were allowed explicitly (`--zip-file`, `--notification-endpoint`, `--query`,
`--output`, `--cli-binary-format`; high-level `aws s3 rm`).

- bash (Git Bash on Windows): deploy, test-pipeline, cleanup: 34 calls, 0 problems.
- PowerShell 5.1: deploy, test-pipeline, cleanup: 34 calls, 0 problems.
- PowerShell scripts also parse cleanly with the PowerShell parser; bash scripts pass `bash -n`.

Problems the dry runs found and that are fixed in these scripts:
- Git Bash rewrote `/aws/lambda/project_function` into `C:/Program Files/Git/aws/lambda/...`
  -> `export MSYS_NO_PATHCONV=1` in every `.sh` script.
- `test-pipeline` with no GuardDuty detector would have called `create-sample-findings --detector-id None`
  -> the scripts now stop with a clear message.

Not verified: a real deploy (needs an AWS account and creates billable resources), real e-mail delivery,
the console steps (they follow the course and AWS's documentation), F5 debugging in VS Code (configuration files
are valid JSON; set a breakpoint and try it).
