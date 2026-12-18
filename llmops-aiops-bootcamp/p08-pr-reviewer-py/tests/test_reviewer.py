"""services/reviewer: post one GitHub review (summary + inline comments), fall back to summary-only on 422."""
import json

import httpx
import pytest
import respx
from fastapi.testclient import TestClient

from conftest import load_service, run_sql, use_nullpool
from fakes import rsa_private_key_pem

FINDINGS = [
    {"file": "test_code.py", "line": 3, "severity": "error", "message": "eval() allows code injection.", "agent": "security"},
    {"file": "test_code.py", "line": "2", "severity": "warning", "message": "Hardcoded password.", "agent": "architecture"},
    {"file": "test_code.py", "line": None, "severity": "info", "message": "File has no docstring.", "agent": "style"},
]


@pytest.fixture()
def reviewer(clean_db, monkeypatch):
    pem, _ = rsa_private_key_pem()
    monkeypatch.setenv("GITHUB_APP_PRIVATE_KEY", pem)
    monkeypatch.setenv("GITHUB_APP_ID", "123456")
    main = load_service("reviewer")["main"]
    use_nullpool(main)
    return main


def seed():
    return run_sql("INSERT INTO pull_requests (repo_full_name, pr_number, head_sha, installation_id) "
                   "VALUES ('octo/demo', 7, 'sha-1', 42) RETURNING id")[0]["id"]


def post(main, pr_id, findings):
    return TestClient(main.app).post("/post-review", json={
        "pr_id": str(pr_id), "repo_full_name": "octo/demo", "pr_number": 7, "installation_id": 42, "findings": findings})


def test_summary_text(reviewer):
    s = reviewer._build_summary(FINDINGS[:1])
    assert s == "## AI Code Review\n\n**[ERROR]** `test_code.py:3` (security)\neval() allows code injection.\n"


@respx.mock
def test_review_with_inline_comments(reviewer):
    respx.post("https://api.github.com/app/installations/42/access_tokens").mock(return_value=httpx.Response(201, json={"token": "fake-installation-token"}))
    reviews = respx.post("https://api.github.com/repos/octo/demo/pulls/7/reviews").mock(return_value=httpx.Response(200, json={"id": 1}))
    pr_id = seed()
    assert post(reviewer, pr_id, FINDINGS).json() == {"status": "ok"}
    body = json.loads(reviews.calls.last.request.content)
    assert body["event"] == "COMMENT" and body["body"].startswith("## AI Code Review")
    assert [(c["path"], c["line"], c["side"]) for c in body["comments"]] == [("test_code.py", 3, "RIGHT"), ("test_code.py", 2, "RIGHT")]
    assert reviews.calls.last.request.headers["Authorization"] == "Bearer fake-installation-token"
    assert run_sql("SELECT status FROM pull_requests")[0]["status"] == "reviewed"


@respx.mock
def test_422_falls_back_to_summary_only(reviewer):
    respx.post("https://api.github.com/app/installations/42/access_tokens").mock(return_value=httpx.Response(201, json={"token": "t"}))
    reviews = respx.post("https://api.github.com/repos/octo/demo/pulls/7/reviews").mock(
        side_effect=[httpx.Response(422, json={"message": "Unprocessable Entity"}), httpx.Response(200, json={"id": 2})])
    pr_id = seed()
    assert post(reviewer, pr_id, FINDINGS).status_code == 200
    first, second = (json.loads(c.request.content) for c in reviews.calls)
    assert "comments" in first and "comments" not in second       # the retry DROPS the inline comments


@respx.mock
def test_no_findings_still_asks_for_a_token(reviewer):
    token = respx.post("https://api.github.com/app/installations/42/access_tokens").mock(return_value=httpx.Response(201, json={"token": "t"}))
    reviews = respx.post("https://api.github.com/repos/octo/demo/pulls/7/reviews")
    pr_id = seed()
    assert post(reviewer, pr_id, []).json() == {"status": "ok"}
    assert token.called and not reviews.called
    assert run_sql("SELECT status FROM pull_requests")[0]["status"] == "pending"   # not marked reviewed
