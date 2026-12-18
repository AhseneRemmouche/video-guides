# Runs the course's four task functions in order, on your own computer, without Docker,
# Airflow or Snowflake:  uv run python tests/run_local.py   (add --live to call OpenSky once)
# The scripts in scripts/ are NOT changed; this file only gives them what Airflow would give.
import contextlib
import json
import shutil
import sys
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))   # so "scripts" can be imported
from tests import fake_airflow, fake_snowflake                     # noqa: E402

PROJECT = fake_airflow.PROJECT
FIXTURE = PROJECT / "fixtures" / "opensky_sample.json"
LIVE = "--live" in sys.argv

# 1. A fresh local "warehouse" with the course's schema and table
shutil.rmtree(fake_airflow.LOCAL_AIRFLOW, ignore_errors=True)
fake_airflow.LOCAL_AIRFLOW.mkdir(parents=True)
warehouse = fake_snowflake.Warehouse(fake_airflow.LOCAL_AIRFLOW / "warehouse.duckdb")
warehouse.run("USE FLIGHTS")
for name in ("create_schema.sql", "create_table.sql"):
    warehouse.run((PROJECT / "sql" / name).read_text())

# 2. Fakes go in BEFORE the scripts are imported
fake_snowflake.install(warehouse)
fake_airflow.install_fake_basehook(fake_airflow.FakeConnection())
from scripts import bronze_layer, silver_layer, gold_layer, snowflake_implement  # noqa: E402

LocalPath = fake_airflow.remapped_path_class()
for module in (bronze_layer, silver_layer, gold_layer):
    module.Path = LocalPath                 # /opt/airflow/... -> ./local_airflow/...


def fake_get(url, timeout):
    """Answers the OpenSky call from the saved sample instead of the internet."""
    print(f"  [fixture] GET {url} -> {FIXTURE.name}")
    response = mock.Mock()
    response.json.return_value = json.loads(FIXTURE.read_text())
    response.raise_for_status.return_value = None
    return response


def run_pipeline(window_text):
    """bronze >> silver >> gold >> snowflake, sharing one XCom store, like one DAG run."""
    start = fake_airflow.window(window_text)
    xcoms = {}
    tasks = [("bronze_ingest", bronze_layer.run_bronze_ingestion),
             ("silver_transform", silver_layer.run_silver_transform),
             ("gold_layer", gold_layer.run_gold_layer),
             ("snowflake_load", snowflake_implement.snowflake_load)]
    print(f"\n=== DAG run for window {window_text} ===")
    for task_id, function in tasks:
        print(f"- {task_id}")
        function(**fake_airflow.make_context(xcoms, task_id, start))
    for (task_id, key), value in xcoms.items():
        print(f"  XCom {task_id}.{key} = {Path(value).relative_to(PROJECT).as_posix()}")


def count_rows():
    return warehouse.run("SELECT COUNT(*) FROM FLIGHTS.FLIGHTS_SCHEMA.FLIGHT_TABLE").fetchone()[0]


patcher = contextlib.nullcontext() if LIVE else mock.patch.object(bronze_layer.requests, "get", fake_get)
with patcher:
    run_pipeline("2026-12-15 10:00")
    print("  rows in FLIGHT_TABLE:", count_rows())
    run_pipeline("2026-12-15 10:30")
    print("  rows in FLIGHT_TABLE:", count_rows())
    run_pipeline("2026-12-15 10:30")          # same window again: MERGE updates, adds nothing
    print("  rows in FLIGHT_TABLE:", count_rows())

data = fake_airflow.LOCAL_AIRFLOW / "data"
print("\nFiles written:")
for path in sorted(data.rglob("*.*")):
    print(" ", path.relative_to(PROJECT).as_posix())

print("\nDashboard queries (sql/q*.sql):")
for query in sorted((PROJECT / "sql").glob("q*.sql")):
    try:
        rows = warehouse.run(query.read_text()).fetchall()
        print(f"- {query.name}: {rows[:5]}")
    except Exception as error:
        print(f"- {query.name}: ERROR {type(error).__name__}: {str(error).splitlines()[0]}")
