"""services/learner: turn warning/error findings of a merged PR into per-repo patterns (upsert, frequency + 1)."""
import pytest
from fastapi.testclient import TestClient

from conftest import load_service, run_sql, use_nullpool


@pytest.fixture()
def learner(clean_db):
    main = load_service("learner")["main"]
    use_nullpool(main)
    return main


def seed(repo="octo/demo"):
    pr_id = run_sql("INSERT INTO pull_requests (repo_full_name, pr_number, head_sha, installation_id) "
                    "VALUES ($1, 7, 'sha-1', 42) RETURNING id", repo)[0]["id"]
    for sev, msg in [("error", "eval() allows code injection."), ("warning", "Hardcoded password."), ("info", "No docstring.")]:
        run_sql("INSERT INTO findings (pr_id, file, line, severity, message, agent) VALUES ($1, 'test_code.py', 1, $2, $3, 'security')",
                pr_id, sev, msg)
    return pr_id


def patterns():
    return {(r["repo_full_name"], r["pattern_text"]): r["frequency"]
            for r in run_sql("SELECT repo_full_name, pattern_text, frequency FROM patterns")}


def test_learn_upserts_patterns(learner):
    c = TestClient(learner.app)
    pr1, pr2 = seed(), seed()
    assert c.post("/learn", json={"repo_full_name": "octo/demo", "pr_id": str(pr1)}).json() == {"status": "ok"}
    assert patterns() == {("octo/demo", "eval() allows code injection."): 1, ("octo/demo", "Hardcoded password."): 1}
    c.post("/learn", json={"repo_full_name": "octo/demo", "pr_id": str(pr2)})
    assert patterns() == {("octo/demo", "eval() allows code injection."): 2, ("octo/demo", "Hardcoded password."): 2}


def test_patterns_are_per_repo(learner):
    c = TestClient(learner.app)
    c.post("/learn", json={"repo_full_name": "octo/demo", "pr_id": str(seed("octo/demo"))})
    c.post("/learn", json={"repo_full_name": "acme/api", "pr_id": str(seed("acme/api"))})
    assert patterns()[("acme/api", "Hardcoded password.")] == 1     # a separate row, not a shared one


def test_bad_request_is_rejected(learner):
    assert TestClient(learner.app).post("/learn", json={"repo_full_name": "octo/demo"}).status_code == 422
