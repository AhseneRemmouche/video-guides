"""Shared test helpers: load one service at a time, a real local PostgreSQL, fake GitHub, fake LLM.

Every service has its own main.py / models.py (and some a worker.py / graph.py), so the
modules are loaded one service at a time with that service's folder first on sys.path.
"""
import os
import pathlib
import subprocess
import sys

import pytest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHARED = ("main", "models", "worker", "graph")

# A throwaway local database: docker run ... postgres:15-alpine with trust auth (no password), see README.md.
TEST_DB = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+asyncpg://user@localhost:55432/codereviewer"
)
os.environ["DATABASE_URL"] = TEST_DB
os.environ.setdefault("REDIS_URL", "redis://localhost:56379/0")
os.environ.setdefault("OPENAI_API_KEY", "sk-test-not-a-real-key")  # graph.py builds OpenAI() at import
os.environ.setdefault("ANTHROPIC_API_KEY", "test-not-a-real-key")


def load_service(name, overlay=None):
    """Import services/<name>/main.py (and friends). overlay = folder(s) whose files win
    (e.g. "fixes", "claude", or ["fixes/claude", "fixes"]); the first one listed wins."""
    for m in SHARED:
        sys.modules.pop(m, None)
    overlays = [overlay] if isinstance(overlay, str) else list(overlay or [])
    dirs = [str(ROOT / o / "services" / name) for o in overlays] + [str(ROOT / "services" / name)]
    for d in reversed(dirs):
        sys.path.insert(0, d)
    try:
        import importlib
        import main  # noqa: F401
        if any((pathlib.Path(d) / "worker.py").exists() for d in dirs):
            importlib.import_module("worker")  # the learner's main.py does not import its worker
        mods = {m: sys.modules[m] for m in SHARED if m in sys.modules}
    finally:
        for d in dirs:
            sys.path.remove(d)
    return mods


def use_nullpool(main_module):
    """The services create one pooled engine at import. TestClient runs each client in its own
    event loop, and asyncpg connections cannot move between loops, so tests swap in a NullPool engine."""
    from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import NullPool

    engine = create_async_engine(TEST_DB, poolclass=NullPool)
    main_module.AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def run_sql(sql, *params):
    """Run one SQL statement with psycopg-free asyncpg and return rows."""
    import asyncio
    import asyncpg

    async def go():
        conn = await asyncpg.connect(TEST_DB.replace("postgresql+asyncpg://", "postgresql://"))
        try:
            return await conn.fetch(sql, *params)
        finally:
            await conn.close()

    return asyncio.run(go())


def alembic(*args):
    """Run the project's Alembic exactly like migration-job.yaml does (working dir = db/)."""
    return subprocess.run(
        [sys.executable, "-m", "alembic", "-c", "alembic.ini", *args],
        cwd=ROOT / "db", capture_output=True, text=True, env={**os.environ, "DATABASE_URL": TEST_DB},
    )


@pytest.fixture(scope="session")
def migrated_db():
    """Fresh schema: downgrade to base, then upgrade head (the course's 0001_initial migration)."""
    down = alembic("downgrade", "base")
    assert down.returncode == 0, down.stderr
    up = alembic("upgrade", "head")
    assert up.returncode == 0, up.stderr
    return TEST_DB


@pytest.fixture()
def clean_db(migrated_db):
    run_sql("TRUNCATE findings, patterns, pull_requests CASCADE")
    return migrated_db
