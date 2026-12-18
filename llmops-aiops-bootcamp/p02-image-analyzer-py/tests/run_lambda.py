"""Run the course's Lambda handler locally with fake AWS answers (no AWS account, no cost).

Usage:  uv run python tests/run_lambda.py
botocore's Stubber replaces the network: every Rekognition and Bedrock call must match
what we queue here, and the queued answer comes back instead of a real one.
"""
import base64
import importlib.util
import io
import json
import os
import pathlib
import sys

from botocore.response import StreamingBody
from botocore.stub import Stubber

sys.dont_write_bytecode = True  # keep __pycache__ out of lambda/ (Terraform zips that folder)
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")  # boto3.client() needs a region at import time

HERE = pathlib.Path(__file__).resolve().parent
HANDLER_FILE = HERE.parent / "lambda" / "image_analyzer.py"
spec = importlib.util.spec_from_file_location("image_analyzer", HANDLER_FILE)
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)  # creates app.rekognition and app.bedrock_runtime

FAKE_IMAGE = b"\x89PNG\r\n\x1a\n fake bytes"  # Rekognition is stubbed, so any bytes will do
MODEL_ID = "mistral.mistral-small-2402-v1:0"


def api_gateway_event(body):
    """The parts of an API Gateway (REST, AWS_PROXY) event the handler reads."""
    return {"httpMethod": "POST", "path": "/analyze", "headers": {"Content-Type": "application/json"},
            "body": body, "isBase64Encoded": False}


def bedrock_body(text):
    raw = json.dumps({"outputs": [{"text": text, "stop_reason": "stop"}]}).encode()
    return StreamingBody(io.BytesIO(raw), len(raw))


def run(title, event, labels=None, bedrock_text=None, bedrock_error=None):
    print(f"--- {title}")
    with Stubber(app.rekognition) as rek, Stubber(app.bedrock_runtime) as br:
        if labels is not None:
            rek.add_response(
                "detect_labels",
                {"Labels": [{"Name": n, "Confidence": c} for n, c in labels]},
                {"Image": {"Bytes": FAKE_IMAGE}, "MaxLabels": 10, "MinConfidence": 80},
            )
        if bedrock_text is not None or bedrock_error:
            names = ", ".join(n for n, _ in labels)
            expected = {
                "body": json.dumps({
                    "prompt": f"Based on these labels: {names}. "
                              "Generate ONE clear and natural English sentence describing the image.",
                    "max_tokens": 100, "temperature": 0.5, "top_p": 0.9}),
                "modelId": MODEL_ID, "contentType": "application/json", "accept": "application/json",
            }
            if bedrock_error:
                br.add_client_error("invoke_model", service_error_code=bedrock_error,
                                    service_message="You don't have access to the model with the specified model ID.",
                                    http_status_code=403, expected_params=expected)
            else:
                br.add_response("invoke_model", {"body": bedrock_body(bedrock_text),
                                                 "contentType": "application/json"}, expected)
        result = app.lambda_handler(event, None)
        rek.assert_no_pending_responses()
        br.assert_no_pending_responses()
    print("statusCode:", result["statusCode"])
    print("headers:", result["headers"])
    print("body:", result["body"])
    return result


b64 = base64.b64encode(FAKE_IMAGE).decode()
ok = run("1. happy path: labels -> sentence",
         api_gateway_event(json.dumps({"image": b64})),
         labels=[("Dog", 98.4), ("Ball", 91.2), ("Grass", 85.0)],
         bedrock_text=" A dog is playing with a ball on the grass.\n")
assert ok["statusCode"] == 200 and json.loads(ok["body"])["labels"] == ["Dog", "Ball", "Grass"]

r = run("2. no image in the body -> 400", api_gateway_event(json.dumps({})))
assert r["statusCode"] == 400

r = run("3. Rekognition finds nothing above 80% -> 200, no Bedrock call",
        api_gateway_event(json.dumps({"image": b64})), labels=[])
assert r["statusCode"] == 200 and json.loads(r["body"])["labels"] == []

r = run("4. Bedrock refuses (no model access) -> 500 with the AWS message",
        api_gateway_event(json.dumps({"image": b64})),
        labels=[("Lion", 99.1), ("Wildlife", 97.0), ("Mammal", 96.5)], bedrock_error="AccessDeniedException")
assert r["statusCode"] == 500

r = run("5. request without a body (API Gateway sends body: null) -> 500", api_gateway_event(None))
assert r["statusCode"] == 500

r = run("6. body is not base64 -> 500", api_gateway_event(json.dumps({"image": "not base64!"})))
assert r["statusCode"] == 500

print("\nall 6 runs behaved as expected")
