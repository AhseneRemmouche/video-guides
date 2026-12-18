"""Send a fake GitHub "pull_request opened" event, signed like GitHub signs it, to a running gateway.

Run the gateway first (VS Code: "Gateway: uvicorn on :8000"), then:
    uv run --env-file .env python tests/send_signed_event.py [URL] [--wrong-secret]
"""
import hashlib
import hmac
import json
import os
import sys

import httpx

url = next((a for a in sys.argv[1:] if a.startswith("http")), "http://localhost:8000/webhook/github")
secret = os.environ.get("GITHUB_WEBHOOK_SECRET", "")
if "--wrong-secret" in sys.argv:
    secret += "-wrong"

event = {
    "action": "opened",
    "pull_request": {"number": 1, "merged": False, "head": {"sha": "0123abc"}},
    "repository": {"full_name": "your-user/your-repo"},
    "installation": {"id": 12345678},
}
body = json.dumps(event).encode()
signature = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()

r = httpx.post(url, content=body, headers={"X-Hub-Signature-256": signature, "X-GitHub-Event": "pull_request",
                                           "Content-Type": "application/json"}, timeout=30)
print(r.status_code, r.text)
