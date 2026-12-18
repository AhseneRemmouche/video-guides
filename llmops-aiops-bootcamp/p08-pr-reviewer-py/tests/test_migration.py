"""db/: Alembic upgrade / downgrade against a real PostgreSQL 15 (same major version as RDS)."""
from conftest import alembic, run_sql


def tables():
    rows = run_sql("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY 1")
    return [r["table_name"] for r in rows]


def test_upgrade_creates_three_tables(migrated_db):
    assert tables() == ["alembic_version", "findings", "patterns", "pull_requests"]
    assert run_sql("SELECT version_num FROM alembic_version")[0]["version_num"] == "0001"


def test_server_defaults(clean_db):
    row = run_sql(
        "INSERT INTO pull_requests (repo_full_name, pr_number, head_sha, installation_id) "
        "VALUES ('octo/demo', 7, 'abc123', 12345678901) RETURNING id, status, created_at"
    )[0]
    assert row["status"] == "pending"          # server_default="pending"
    assert row["id"] is not None               # gen_random_uuid()
    assert row["created_at"] is not None       # now()


def test_patterns_unique_per_repo(clean_db):
    run_sql("INSERT INTO patterns (repo_full_name, pattern_text) VALUES ('a/x', 'Hardcoded secret')")
    run_sql("INSERT INTO patterns (repo_full_name, pattern_text) VALUES ('b/y', 'Hardcoded secret')")  # other repo: allowed
    try:
        run_sql("INSERT INTO patterns (repo_full_name, pattern_text) VALUES ('a/x', 'Hardcoded secret')")
        raise AssertionError("duplicate in the same repo should fail")
    except Exception as e:
        assert "unique" in str(e).lower()


def test_downgrade_then_upgrade():
    assert alembic("downgrade", "base").returncode == 0
    assert tables() == ["alembic_version"]
    assert alembic("upgrade", "head").returncode == 0
    assert "findings" in tables()
