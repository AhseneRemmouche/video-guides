# Project 1 · Automated cloud threat response on AWS (Python + uv)

The LLMOps & AIOps Bootcamp's first project, as a real folder: CloudTrail records account activity,
GuardDuty spots threats, an EventBridge rule sends every GuardDuty finding to a Lambda function
(`src/lambda_function.py`, the course's code unchanged, Python 3.14), and the function e-mails a readable
alert through an SNS topic.

```
p01-threat-response-py/
  .vscode/                  extensions, settings, tasks (Ctrl+Shift+B), launch (F5)
  pyproject.toml, uv.lock   uv project (boto3 for the local test; Lambda already has boto3)
  src/lambda_function.py    the Lambda function from the course
  tests/run_lambda.py       local test: 6 GuardDuty-shaped events, SNS stubbed (no AWS calls)
  tests/expected-output.txt what the local test prints
  tests/sample-event.json   one EventBridge event, for `aws lambda invoke`
  infra/                    trust-policy.json, inline-policy.json, event-pattern.json, bucket-policy.json
  scripts/                  deploy, test-pipeline and cleanup (.ps1 for Windows, .sh for macOS/Linux/Git Bash)
                            sample-findings.cmd = the course's test commands
```

## Run it locally (free, no AWS account needed)

```sh
uv sync
uv run python tests/run_lambda.py src/lambda_function.py
```

In VS Code: open this folder, pick the `.venv` interpreter, press Ctrl+Shift+B (local test) or F5 (debug it;
put a breakpoint inside `lambda_handler` first).

## Deploy to AWS (creates real resources; GuardDuty is free for 30 days, then paid)

Install the AWS CLI v2 and run `aws configure` first. Then, from this folder:

```powershell
.\scripts\deploy.ps1 -Email you@example.com          # Windows PowerShell
```
```sh
./scripts/deploy.sh you@example.com                    # macOS / Linux / Git Bash
```

Click the link in the "AWS Notification - Subscription Confirmation" e-mail, then test:

```powershell
.\scripts\test-pipeline.ps1
```
```sh
./scripts/test-pipeline.sh
```

When you are done, delete everything: `.\scripts\cleanup.ps1` or `./scripts/cleanup.sh`.
Also delete the access key of the IAM user you used for testing.
