"""services/orchestrator: GitHub App JWT -> installation token -> diff -> 4 agents (fake LLM) -> DB -> reviewer."""
import json
import uuid

import httpx
import jwt
import pytest
import respx
from fastapi.testclient import TestClient

from conftest import load_service, run_sql, use_nullpool
from fakes import DIFF, FakeAnthropic, FakeOpenAI, rsa_private_key_pem

APP_ID = "123456"


@pytest.fixture()
def app_key(monkeypatch):
    pem, public = rsa_private_key_pem()
    # stored on one line with literal \n, the way a .env file or a CI secret often holds it
    monkeypatch.setenv("GITHUB_APP_PRIVATE_KEY", pem.replace("\n", "\\n"))
    monkeypatch.setenv("GITHUB_APP_ID", APP_ID)
    return public


def make(overlay=None, fake=None):
    mods = load_service("orchestrator", overlay)
    use_nullpool(mods["main"])
    fake = fake or FakeOpenAI()
    mods["graph"].client = fake
    return mods["main"], mods["graph"], fake


def seed_pr():
    pr_id = run_sql("INSERT INTO pull_requests (repo_full_name, pr_number, head_sha, installation_id) "
                    "VALUES ('octo/demo', 7, 'sha-1', 42) RETURNING id")[0]["id"]
    run_sql("INSERT INTO patterns (repo_full_name, pattern_text, frequency) VALUES "
            "('octo/demo', 'Avoid eval()', 5), ('octo/demo', 'No hardcoded secrets', 9), ('other/repo', 'Unrelated', 99)")
    return pr_id


def github_mocks(public_key):
    def token(request):
        claims = jwt.decode(request.headers["Authorization"].split()[1], public_key, algorithms=["RS256"])
        assert claims["iss"] == APP_ID and claims["exp"] - claims["iat"] == 660
        return httpx.Response(201, json={"token": "fake-installation-token"})
    respx.post("https://api.github.com/app/installations/42/access_tokens").mock(side_effect=token)
    diff = respx.get("https://api.github.com/repos/octo/demo/pulls/7").mock(return_value=httpx.Response(200, text=DIFF))
    review = respx.post("http://reviewer:8003/post-review").mock(return_value=httpx.Response(200, json={"status": "ok"}))
    return diff, review


def analyze(main, pr_id):
    body = {"pr_id": str(pr_id), "pr_number": 7, "repo_full_name": "octo/demo", "head_sha": "sha-1", "installation_id": 42}
    return TestClient(main.app).post("/analyze", json=body)


def test_graph_runs_four_agents_in_parallel():
    _, graph, fake = make()
    state = graph.build_graph().invoke({"diff": DIFF, "patterns": ["Avoid eval()"], "findings": []})
    assert len(fake.calls) == 4
    assert {c["model"] for c in fake.calls} == {"gpt-4o-mini"}
    style = [c for c in fake.calls if "code style" in c["messages"][0]["content"]][0]
    assert "Avoid eval()" in style["messages"][0]["content"]          # past patterns go into the style prompt
    agents = sorted(f["agent"] for f in state["findings"])
    # course code: merge_node's list is ADDED to the old one (operator.add), so every finding appears twice
    assert agents == sorted(["static_analysis", "security", "style", "architecture"] * 2)


def test_parse_json_response():
    _, graph, _ = make()
    assert graph.parse_json_response('```json\n[{"a": 1}]\n```') == [{"a": 1}]
    assert graph.parse_json_response('[{"a": 1}]') == [{"a": 1}]
    assert graph.parse_json_response("Sorry, no JSON here") == []


@respx.mock
def test_analyze_end_to_end(clean_db, app_key):
    main, graph, fake = make()
    pr_id = seed_pr()
    diff_route, review_route = github_mocks(app_key)
    r = analyze(main, pr_id)
    assert r.status_code == 202 and r.json() == {"status": "accepted"}
    assert diff_route.calls.last.request.headers["Accept"] == "application/vnd.github.v3.diff"
    style = [c for c in fake.calls if "code style" in c["messages"][0]["content"]][0]["messages"][0]["content"]
    assert "No hardcoded secrets\nAvoid eval()" in style and "Unrelated" not in style   # top patterns, this repo only
    sent = json.loads(review_route.calls.last.request.content)
    assert len(sent["findings"]) == 8                                        # duplicated (see test above)
    assert run_sql("SELECT count(*) AS n FROM findings")[0]["n"] == 8


@respx.mock
def test_fixed_analyze_end_to_end(clean_db, app_key):
    main, graph, fake = make(overlay="fixes")
    pr_id = seed_pr()
    _, review_route = github_mocks(app_key)
    assert analyze(main, pr_id).status_code == 202
    sent = json.loads(review_route.calls.last.request.content)
    assert len(sent["findings"]) == 4
    assert run_sql("SELECT count(*) AS n FROM findings")[0]["n"] == 4


@respx.mock
def test_claude_variant_end_to_end(clean_db, app_key):
    main, graph, fake = make(overlay="claude", fake=FakeAnthropic())
    pr_id = seed_pr()
    _, review_route = github_mocks(app_key)
    assert analyze(main, pr_id).status_code == 202
    assert {c["model"] for c in fake.calls} == {"claude-haiku-5-5"} and len(fake.calls) == 4
    assert len(json.loads(review_route.calls.last.request.content)["findings"]) == 8   # same logic as the course


@respx.mock
def test_claude_fixed_end_to_end(clean_db, app_key):
    main, graph, fake = make(overlay=["fixes/claude", "fixes"], fake=FakeAnthropic())
    pr_id = seed_pr()
    _, review_route = github_mocks(app_key)
    assert analyze(main, pr_id).status_code == 202
    assert len(json.loads(review_route.calls.last.request.content)["findings"]) == 4
