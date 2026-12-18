# Runs the REAL DAG once inside the Airflow 2.9.3 container with dag.test(): real DagBag parsing,
# real task context and real XComs in Postgres. Only the two outside services are replaced:
# OpenSky is answered from fixtures/opensky_sample.json and Snowflake by DuckDB.
# Not part of the course: written for this guide. How to run it: see README.md.
import json
import os
import sys
from pathlib import Path
from unittest import mock

import requests

sys.path.insert(0, "/opt/airflow")
from tests import fake_snowflake  # noqa: E402

HERE = Path("/opt/airflow")
FIXTURE = HERE / "fixtures" / "opensky_sample.json"

# 1. The Snowflake connection, the way Airflow reads it from an environment variable
os.environ["AIRFLOW_CONN_FLIGHT_SNOWFLAKE"] = json.dumps({
    "conn_type": "snowflake",
    "login": "YOUR_SNOWFLAKE_USER",
    "password": "not-a-real-password",
    "extra": {"account": "myorg-myaccount", "warehouse": "COMPUTE_WH", "role": "ACCOUNTADMIN"},
})

# 2. DuckDB stands in for the FLIGHTS database
Path("/tmp/warehouse.duckdb").unlink(missing_ok=True)   # start empty on every run
warehouse = fake_snowflake.Warehouse("/tmp/warehouse.duckdb")
warehouse.run("USE FLIGHTS")
for name in ("create_schema.sql", "create_table.sql"):
    warehouse.run((HERE / "sql" / name).read_text())
fake_snowflake.install(warehouse)


def fake_get(url, timeout):
    print(f"[fixture] GET {url}")
    response = mock.Mock()
    response.json.return_value = json.loads(FIXTURE.read_text())
    response.raise_for_status.return_value = None
    return response


from airflow.models import DagBag  # noqa: E402
import pendulum  # noqa: E402

bag = DagBag("/opt/airflow/dags", include_examples=False)
print("import errors:", bag.import_errors or "none")
dag = bag.get_dag("flights_ops_medallion_pipe")
print("tasks in order:", [t.task_id for t in dag.topological_sort()])
print("schedule:", dag.timetable.summary, "| catchup:", dag.catchup)
now = pendulum.now("UTC")
interval = dag.timetable.infer_manual_data_interval(run_after=now)
print(f"a manual run at {now:%H:%M:%S} UTC gets the window {interval.start:%H:%M} - {interval.end:%H:%M}")

with mock.patch.object(requests, "get", fake_get):
    run = dag.test()

print("run state:", run.state)
for ti in run.get_task_instances():
    print(f"  {ti.task_id:17} {ti.state:8} xcom: {ti.xcom_pull(task_ids=ti.task_id, key=ti.task_id.split('_')[0] + '_file')}")
print("rows in FLIGHT_TABLE:", warehouse.run("SELECT COUNT(*) FROM FLIGHTS.FLIGHTS_SCHEMA.FLIGHT_TABLE").fetchone()[0])
print("window_start stored:", warehouse.run("SELECT DISTINCT window_start FROM FLIGHTS.FLIGHTS_SCHEMA.FLIGHT_TABLE").fetchall())
