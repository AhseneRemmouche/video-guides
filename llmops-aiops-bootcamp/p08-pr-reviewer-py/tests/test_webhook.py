"""services/webhook: parse the GitHub pull_request event, deduplicate, store, queue a Celery task."""
import pytest
from fastapi.testclient import TestClient

from conftest import load_service, run_sql, use_nullpool


def event(action, sha="sha-1", number=7, merged=False):
    return {
        "action": action,
        "pull_request": {"number": number, "merged": merged, "head": {"sha": sha}},
        "repository": {"full_name": "octo/demo"},
        "installation": {"id": 12345678901},
    }


@pytest.fixture()
def webhook(clean_db, monkeypatch):
    return make(monkeypatch)


def make(monkeypatch, overlay=None):
    mods = load_service("webhook", overlay)
    main = mods["main"]
    use_nullpool(main)
    queued = []
    monkeypatch.setattr(main.analyze_pr, "apply_async", lambda args, queue: queued.append(("analyze_pr", args, queue)))
    monkeypatch.setattr(main.trigger_learning, "apply_async", lambda args, queue: queued.append(("trigger_learning", args, queue)))
    main.queued = queued
    return main


def test_opened_stores_and_queues(webhook):
    r = TestClient(webhook.app).post("/events", json=event("opened"))
    assert r.status_code == 202 and r.json() == {"status": "accepted"}
    rows = run_sql("SELECT repo_full_name, pr_number, head_sha, installation_id, status FROM pull_requests")
    assert [dict(x) for x in rows] == [{"repo_full_name": "octo/demo", "pr_number": 7, "head_sha": "sha-1",
                                        "installation_id": 12345678901, "status": "pending"}]
    name, args, queue = webhook.queued[0]
    assert name == "analyze_pr" and queue == "webhook" and args[1:] == [7, "octo/demo", "sha-1", 12345678901]


def test_same_sha_is_deduplicated(webhook):
    c = TestClient(webhook.app)
    c.post("/events", json=event("opened"))
    r = c.post("/events", json=event("reopened"))
    assert r.json() == {"status": "already_processing"}
    assert len(webhook.queued) == 1


def test_new_push_adds_a_row(webhook):
    c = TestClient(webhook.app)
    c.post("/events", json=event("opened", sha="sha-1"))
    c.post("/events", json=event("synchronize", sha="sha-2"))
    assert run_sql("SELECT count(*) AS n FROM pull_requests")[0]["n"] == 2   # nothing is overwritten


@pytest.mark.parametrize("action", ["labeled", "edited", "assigned"])
def test_other_actions_skipped(webhook, action):
    assert TestClient(webhook.app).post("/events", json=event(action)).json() == {"status": "skipped"}


def test_closed_without_merge_is_skipped(webhook):
    c = TestClient(webhook.app)
    c.post("/events", json=event("opened"))
    assert c.post("/events", json=event("closed", merged=False)).json() == {"status": "skipped"}


def test_merged_after_one_push_triggers_learning(webhook):
    c = TestClient(webhook.app)
    c.post("/events", json=event("opened"))
    assert c.post("/events", json=event("closed", merged=True)).json() == {"status": "accepted"}
    assert webhook.queued[-1][0] == "trigger_learning" and webhook.queued[-1][2] == "learning"


def test_merged_after_two_pushes_crashes(webhook):
    """Course code: two rows for the same PR -> scalar_one_or_none() raises MultipleResultsFound -> HTTP 500."""
    c = TestClient(webhook.app, raise_server_exceptions=False)
    c.post("/events", json=event("opened", sha="sha-1"))
    c.post("/events", json=event("synchronize", sha="sha-2"))
    assert c.post("/events", json=event("closed", merged=True)).status_code == 500


def test_fixed_merged_after_two_pushes(clean_db, monkeypatch):
    main = make(monkeypatch, overlay="fixes")
    c = TestClient(main.app)
    c.post("/events", json=event("opened", sha="sha-1"))
    c.post("/events", json=event("synchronize", sha="sha-2"))
    assert c.post("/events", json=event("closed", merged=True)).json() == {"status": "accepted"}
    assert main.queued[-1][0] == "trigger_learning"
