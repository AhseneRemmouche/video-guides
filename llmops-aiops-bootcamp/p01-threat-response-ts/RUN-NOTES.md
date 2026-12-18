# RUN-NOTES (Node + TypeScript) — what was verified, 2026-12-15

Machine: Windows 11, Node 24.22.1, npm 12.1.0; installed: @aws-sdk/client-sns 3.1191, typescript 7.0.2,
esbuild 0.28.2, tsx 4.23, aws-sdk-client-mock 4.1, @types/node 22, @types/aws-lambda 8.10.
(Behind a TLS-inspecting proxy, `npm install` needed `NODE_OPTIONS=--use-system-ca`.)

## Type-check and local test (run)

    npm install
    npm run typecheck    # tsc --noEmit: no errors
    npm test             # 6 cases

The output is saved as `tests/expected-output.txt` and is byte-for-byte identical to the Python project's
`tests/expected-output.txt` (same subjects, messages, return values and error line). SNS is mocked with
aws-sdk-client-mock: no AWS call.

## Bundle (run)

    npm run smoke        # node build.mjs, then node tests/smoke-bundle.mjs

`dist/index.mjs` (about 480 KB, minified ESM for node22) is imported the way Lambda imports it, and its handler
publishes to a fake SNS server on 127.0.0.1 (via the SDK's standard `AWS_ENDPOINT_URL_SNS` variable).
Result: statusCode 200, exactly 1 `Publish` request with the right TopicArn and Subject, signed with SigV4.

Finding while verifying: the first bundle, built without a banner, crashed on import with
`Dynamic require of "node:https" is not supported` (CommonJS parts of the SDK inside an ES module bundle)
-> `build.mjs` adds a `createRequire` banner. The smoke test now passes.

Deploy zip: `dist/index.mjs` at the zip's root (checked in the dry runs), handler `index.handler`, runtime `nodejs22.x`.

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
- deploy.ps1 (TypeScript): npm prints notices on stderr, which PowerShell's `$ErrorActionPreference = "Stop"` turned into
  a terminating NativeCommandError before the zip step -> `npm run build` now runs with "Continue" and is judged by its exit code.

Not verified: a real deploy (needs an AWS account and creates billable resources), real e-mail delivery,
the console steps (they follow the course and AWS's documentation), F5 debugging in VS Code (configuration files
are valid JSON; set a breakpoint and try it).
