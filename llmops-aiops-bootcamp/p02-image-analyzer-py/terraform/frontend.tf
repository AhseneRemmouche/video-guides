# Homework from lecture 22: upload the front end with Terraform instead of by hand.
# The page is read from ../frontend/index.html and its placeholder line is replaced
# by the real API URL, so there is nothing to edit or upload after `terraform apply`.
resource "aws_s3_object" "index_html" {
  bucket       = aws_s3_bucket.frontend_bucket.id
  key          = "index.html"
  content_type = "text/html"
  content = replace(
    file("${path.module}/../frontend/index.html"),
    "const API_ENDPOINT = 'YOUR_API_GATEWAY_INVOKE_URL'",
    "const API_ENDPOINT = '${aws_api_gateway_stage.stage.invoke_url}/analyze'"
  )

  depends_on = [aws_s3_bucket_policy.frontend_policy]
}

output "frontend_url" {
  description = "Open this address in a browser (S3 website endpoints are HTTP only)"
  value       = "http://${aws_s3_bucket_website_configuration.frontend_website.website_endpoint}"
}
