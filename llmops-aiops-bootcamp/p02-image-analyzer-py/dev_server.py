"""Try the whole app on your own computer before deploying it.

    uv run python dev_server.py --fake   # fake Rekognition + Bedrock answers: free, no AWS account needed
    uv run python dev_server.py          # real Rekognition + Bedrock with your `aws configure` user (a few cents)

Then open http://localhost:8000. The page is frontend/index.html, served with its API_ENDPOINT
pointed at this server; POST /analyze is turned into an API Gateway-style event for lambda_handler,
exactly the shape the deployed Lambda receives.
"""
import argparse
import importlib.util
import io
import json
import os
import pathlib
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.dont_write_bytecode = True  # keep __pycache__ out of lambda/ (Terraform zips that folder)
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")

ROOT = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("image_analyzer", ROOT / "lambda" / "image_analyzer.py")
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)

PLACEHOLDER = "const API_ENDPOINT = 'YOUR_API_GATEWAY_INVOKE_URL'"


class FakeRekognition:
    def detect_labels(self, Image, MaxLabels, MinConfidence):
        print(f"[fake] detect_labels: {len(Image['Bytes'])} bytes, MaxLabels={MaxLabels}, MinConfidence={MinConfidence}")
        return {"Labels": [{"Name": "Dog", "Confidence": 98.4}, {"Name": "Ball", "Confidence": 91.2},
                           {"Name": "Grass", "Confidence": 85.0}]}


class FakeBedrock:
    def invoke_model(self, body, modelId, contentType, accept):
        print(f"[fake] invoke_model {modelId}: {json.loads(body)['prompt']}")
        raw = json.dumps({"outputs": [{"text": " A dog chases a ball across the grass.", "stop_reason": "stop"}]})
        return {"body": io.BytesIO(raw.encode())}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in ("/", "/index.html"):
            self.send_error(404)
            return
        html = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
        html = html.replace(PLACEHOLDER, "const API_ENDPOINT = '/analyze'")
        self._send(200, {"Content-Type": "text/html; charset=utf-8"}, html)

    def do_POST(self):
        if self.path != "/analyze":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length", 0))
        event = {"httpMethod": "POST", "path": "/analyze", "headers": dict(self.headers),
                 "body": self.rfile.read(length).decode() if length else None, "isBase64Encoded": False}
        result = app.lambda_handler(event, None)  # set a breakpoint inside lambda_handler to step through
        self._send(result["statusCode"], result.get("headers", {}), result["body"])

    def _send(self, status, headers, body):
        data = body.encode()
        self.send_response(status)
        for k, v in headers.items():
            self.send_header(k, v)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--fake", action="store_true", help="use fake Rekognition and Bedrock answers")
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    if args.fake:
        app.rekognition, app.bedrock_runtime = FakeRekognition(), FakeBedrock()
    mode = "FAKE AWS answers" if args.fake else "REAL Rekognition + Bedrock"
    print(f"Serving on http://localhost:{args.port}  ({mode}); Ctrl+C to stop")
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()
