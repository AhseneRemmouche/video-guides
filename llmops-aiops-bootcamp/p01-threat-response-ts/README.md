# Project 1 · Automated cloud threat response on AWS (Node + TypeScript)

The LLMOps & AIOps Bootcamp's first project, with the Lambda function ported from the course's Python to
TypeScript for the `nodejs22.x` runtime. Same logic, same alert text; it publishes with
`@aws-sdk/client-sns` (AWS SDK for JavaScript v3). CloudTrail records account activity, GuardDuty spots threats,
an EventBridge rule sends every finding to the function, and the function e-mails an alert through SNS.

```
p01-threat-response-ts/
  .vscode/                  extensions, settings, tasks (Ctrl+Shift+B), launch (F5)
  package.json, package-lock.json, tsconfig.json
  build.mjs                 esbuild: src/index.ts -> dist/index.mjs (one file for Lambda)
  src/index.ts              the Lambda function (handler: index.handler)
  tests/run-handler.ts      local test: 6 GuardDuty-shaped events, SNS mocked (aws-sdk-client-mock)
  tests/expected-output.txt what the local test prints (identical to the Python version's)
  tests/smoke-bundle.mjs    loads dist/index.mjs and publishes to a fake SNS server on localhost
  tests/sample-event.json   one EventBridge event, for `aws lambda invoke`
  infra/                    trust-policy.json, inline-policy.json, event-pattern.json, bucket-policy.json
  scripts/                  deploy, test-pipeline and cleanup (.ps1 for Windows, .sh for macOS/Linux/Git Bash)
                            sample-findings.cmd = the course's test commands
```

## Run it locally (free, no AWS account needed)

```sh
npm install
npm run typecheck     # tsc --noEmit
npm test              # the 6 local cases
npm run smoke         # bundle, then run the bundle against a fake SNS endpoint
```

In VS Code: open this folder, press Ctrl+Shift+B (local test) or F5 (debug it; put a breakpoint inside
`handler` in `src/index.ts` first).

## Deploy to AWS (creates real resources; GuardDuty is free for 30 days, then paid)

Install the AWS CLI v2 and run `aws configure` first. Then, from this folder:

```powershell
.\scripts\deploy.ps1 -Email you@example.com          # Windows PowerShell
```
```sh
./scripts/deploy.sh you@example.com                    # macOS / Linux / Git Bash
```

Confirm the subscription e-mail, then run `scripts/test-pipeline` (.ps1 or .sh).
When you are done, run `scripts/cleanup` (.ps1 or .sh) and delete the test IAM user's access key.
