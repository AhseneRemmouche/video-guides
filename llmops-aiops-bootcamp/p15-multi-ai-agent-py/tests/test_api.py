"""The FastAPI backend with FastAPI's TestClient; the agent function is replaced."""
from fastapi.testclient import TestClient

import app.backend.api as api

client = TestClient(api.app)
BODY = {"model_name": "openai/gpt-oss-120b", "system_prompt": "Be brief.", "messages": ["Hi"], "allow_search": False}


def test_valid_request(monkeypatch):
    calls = []
    monkeypatch.setattr(api, "get_response_from_ai_agents", lambda *a: calls.append(a) or "fake answer")
    r = client.post("/chat", json=BODY)
    assert r.status_code == 200 and r.json() == {"response": "fake answer"}
    assert calls == [("openai/gpt-oss-120b", ["Hi"], False, "Be brief.")]   # order of the arguments


def test_unknown_model_is_400():
    r = client.post("/chat", json={**BODY, "model_name": "llama3-70b-8192"})
    assert r.status_code == 400 and r.json() == {"detail": "Invalid model name"}


def test_missing_fields_is_422():
    r = client.post("/chat", json={"model_name": "openai/gpt-oss-120b"})
    assert r.status_code == 422
    assert {e["loc"][-1] for e in r.json()["detail"]} == {"system_prompt", "messages", "allow_search"}


def test_agent_error_is_500(monkeypatch):
    def boom(*a):
        raise RuntimeError("Groq is down")
    monkeypatch.setattr(api, "get_response_from_ai_agents", boom)
    r = client.post("/chat", json=BODY)
    assert r.status_code == 500
    assert r.json()["detail"].startswith("Failed to get AI response | Error: Groq is down | File: ")
