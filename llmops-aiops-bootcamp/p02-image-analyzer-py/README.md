# Project 2 · AI image analyzer (Python + uv + Terraform)

Course: LLMOps And AIOps Bootcamp, Section 3 "Infrastructure as Code for a Generative AI Image App".
A web page (S3 website) sends a photo to API Gateway; a Python Lambda asks Amazon Rekognition for labels and a
Mistral model on Amazon Bedrock for one sentence. Terraform creates all 23 AWS resources (22 from the course plus the
uploaded page).

## Folders
- `frontend/index.html`  the page (course file; API address left as the placeholder `YOUR_API_GATEWAY_INVOKE_URL`)
- `lambda/image_analyzer.py`  the course's Lambda, unchanged
- `terraform/`  `main.tf` (course file, "runs today" edits: AWS provider ~> 6.0, runtime python3.14, path.module,
  depends_on), `variables.tf`, `outputs.tf` (course files), `frontend.tf` (the lecture-22 homework: uploads the page
  with the real API address filled in)
- `tests/run_lambda.py`  runs the handler with fake AWS answers (botocore Stubber)
- `dev_server.py`  local server: the page + POST /analyze -> lambda_handler (`--fake` = no AWS calls)

## Run locally (free, no AWS account)
    uv sync
    uv run python tests/run_lambda.py
    uv run python dev_server.py --fake      # open http://localhost:8000

## Deploy (needs `aws configure` with your own IAM user; creates billable resources)
    cd terraform
    terraform init
    terraform plan
    terraform apply        # type yes; open the frontend_url output
    terraform destroy      # type yes when you are done

Never commit `terraform/terraform.tfstate*` or AWS keys. There is no `.env`: credentials come from `aws configure`.
