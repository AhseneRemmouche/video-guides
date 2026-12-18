"""services/gateway: HMAC SHA-256 check, then forward the raw body to the webhook service."""
import hashlib
import hmac
import json

import httpx
import pytest
import respx
from fastapi.testclient import TestClient

from conftest import load_service

SECRET = "test-webhook-secret"


@pytest.fixture()
def gateway(monkeypatch):
    monkeypatch.setenv("GITHUB_WEBHOOK_SECRET", SECRET)
    return load_service("gateway")["main"]


def sign(body: bytes, secret: str = SECRET) -> str:
    return "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()


def test_health(gateway):
    assert TestClient(gateway.app).get("/health").json() == {"status": "ok"}


def test_metrics_endpoint(gateway):
    r = TestClient(gateway.app).get("/metrics")
    assert r.status_code == 200 and "http_request" in r.text


@respx.mock
def test_valid_signature_is_forwarded(gateway):
    route = respx.post("http://webhook:8001/events").mock(return_value=httpx.Response(202, json={"status": "accepted"}))
    body = json.dumps({"action": "opened", "number": 1}).encode()
    r = TestClient(gateway.app).post(
        "/webhook/github", content=body,
        headers={"X-Hub-Signature-256": sign(body), "X-GitHub-Event": "pull_request"},
    )
    assert r.status_code == 200 and r.json() == {"status": "ok"}
    sent = route.calls.last.request
    assert sent.content == body                         # the exact bytes GitHub signed
    assert "x-github-event" not in sent.headers         # GitHub's headers are NOT passed on


@respx.mock
def test_bad_signature_is_rejected(gateway):
    route = respx.post("http://webhook:8001/events")
    body = b'{"action": "opened"}'
    r = TestClient(gateway.app).post("/webhook/github", content=body, headers={"X-Hub-Signature-256": sign(body, "wrong")})
    assert r.status_code == 401 and r.json() == {"detail": "Invalid signature"}
    assert not route.called


def test_missing_signature_is_rejected(gateway):
    assert TestClient(gateway.app).post("/webhook/github", content=b"{}").status_code == 401


@respx.mock
def test_empty_secret_accepts_anyone(monkeypatch):
    """If GITHUB_WEBHOOK_SECRET is never set, the default "" is used: anyone can sign with an empty key."""
    monkeypatch.delenv("GITHUB_WEBHOOK_SECRET", raising=False)
    gw = load_service("gateway")["main"]
    respx.post("http://webhook:8001/events").mock(return_value=httpx.Response(202))
    body = b'{"action": "opened"}'
    r = TestClient(gw.app).post("/webhook/github", content=body, headers={"X-Hub-Signature-256": sign(body, "")})
    assert r.status_code == 200
