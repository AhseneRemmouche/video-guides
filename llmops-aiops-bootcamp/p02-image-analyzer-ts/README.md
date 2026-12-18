# Project 2 · AI image analyzer (Node + TypeScript + Terraform)

TypeScript port of the course's Python Lambda (AWS SDK for JavaScript v3), same front end and Terraform,
with the Lambda on the nodejs24.x runtime.

## Folders
- `frontend/index.html`  the course page (API address = placeholder)
- `lambda/src/image_analyzer.ts`  the handler; `npm run build` bundles it to `lambda/dist/index.mjs`
- `terraform/`  course files; main.tf zips `../lambda/dist`, handler `index.handler`, runtime `nodejs24.x`,
  AWS provider ~> 6.0; `frontend.tf` uploads the page with the real API address
- `tests/image_analyzer.test.ts`  node:test + aws-sdk-client-mock, no AWS calls
- `dev-server.ts`  local server (`npm run dev:fake` = no AWS calls)

## Run locally (free)
    npm install
    npm run typecheck
    npm test
    npm run dev:fake        # open http://localhost:8000

## Deploy (needs `aws configure`; creates billable resources)
    npm run build           # ALWAYS before plan/apply: Terraform zips lambda/dist
    cd terraform
    terraform init
    terraform apply         # type yes; open the frontend_url output
    terraform destroy
