# RUN-NOTES (what was verified, 2026-12-15)

- Node 24.22.1, npm install: @aws-sdk/client-rekognition 3.1191.0 (+ bedrock-runtime), typescript 5.9.3,
  esbuild 0.25.12, tsx 4.23.16, aws-sdk-client-mock 4.1.0.
- `npm run typecheck` (tsc --noEmit): no errors.
- `npm run build`: lambda/dist/index.mjs, 1.4 MB, ESM; importing it gives `handler` (function); calling it with
  `{body:'{}'}` returns 400.
- `npm test`: 5 tests pass (output in tests/test_output.txt).
- `npm run dev:fake`: page served with API_ENDPOINT rewritten; POST /analyze returns the fake result.
- Terraform 1.14 in Docker: fmt -check and validate pass with hashicorp/aws 6.75.0 (nodejs24.x is rejected by
  provider 5.100.0).

Differences from the Python handler (deliberate, documented in the guide)
- `body: null` -> 400 (Python: 500). Invalid base64 does not throw in Node (Buffer is lenient); Rekognition would
  reject the garbage bytes instead.

Not verified: terraform apply/destroy, real AWS calls, the deployed page.
