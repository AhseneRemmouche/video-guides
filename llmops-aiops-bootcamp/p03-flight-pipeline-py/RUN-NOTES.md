# What was verified, and how (2026-12-15)

Machine: Windows 11, Docker Desktop (engine 29.5.3), uv 0.11.7. No Snowflake or AWS account was used.

## 1. The course's stack in Docker (Airflow 2.9.3 + Postgres 15)
- `docker compose up -d` with a `.env` made from `.env.example` (random local passwords) and a temporary
  override that moved the host ports to 18080/15432 because 8080/5432 were already taken on this machine.
- airflow-init exited with code 0: `db init` (prints "DeprecationWarning: `db init` is deprecated"), `db migrate`,
  `User "admin" created with role "Admin"`.
- The webserver logged "No response from gunicorn master within 120 seconds" on its first start, was restarted by
  `restart: always`, and answered `/health` with HTTP 200 a minute later.
- `airflow version` = 2.9.3, executor = SequentialExecutor (the compose file sets none), Python 3.12,
  pandas 2.1.4, snowflake-connector-python 3.11.0, apache-airflow-providers-snowflake 5.6.0 (all in the image).
- `airflow dags list`: flights_ops_medallion_pipe, paused = True (new DAGs start paused).
  `airflow dags list-import-errors`: "No data found".
- `tests/dag_test_offline.py` (inside the scheduler container, duckdb installed with pip): `dag.test()` ran all four
  tasks with the real task context and real XComs in Postgres. Output: `tests/dag_test_output.txt`.
  run_type=manual got data_interval 02:30-03:00 for a run at 03:19 UTC (the last complete 30-minute window).
  The Snowflake connection came from the `AIRFLOW_CONN_FLIGHT_SNOWFLAKE` variable through the real BaseHook;
  snowflake.connector.connect was replaced by DuckDB; 48 MERGE statements, 48 rows.
- Airflow warned "empty cryptography key - values will not be stored encrypted": with this compose file the
  connection password is stored unencrypted in Postgres (no Fernet key set).
- `docker compose down -v --rmi all --dry-run` accepted; stack removed with `docker compose down -v`.

## 2. The task functions on the host (`tests/run_local.py`)
- `uv sync` (Python 3.12.12, pandas 2.1.4, numpy 1.26.4, requests 2.32.3, duckdb 2.0.1), then
  `uv run python tests/run_local.py`. Output: `tests/run_local_output.txt`.
- Three runs (windows 10:00, 10:30, 10:30 again): 48 -> 96 -> 96 rows. A new window adds one row per country;
  the same window again only updates (the MERGE works as an upsert).
- All three runs wrote the same `flights_silver_20261215.csv` / `flights_gold_20261215.csv`: `ds_nodash` holds the
  date only, so later runs on the same day overwrite the earlier silver and gold files.
- Dashboard queries run on DuckDB (dialect differences are translated in `tests/fake_snowflake.py`):
  query 3 exactly as in DOCUMENTATION.md fails with a syntax error at the second SELECT (as in lecture 31);
  the daily trend query returns one point; grouping by window_start returns one point per run.

## 3. Facts checked against documentation
- OpenSky REST docs: 17 state-vector fields (18 with `extended=1`), velocity in m/s, anonymous users get the most
  recent data at 10-second resolution and 400 credits per day; a global /states/all costs 4 credits. One real
  anonymous call on 2026-12-15 returned HTTP 200 with 7,068 states of 17 fields (the fixture is 300 of them).
- Snowflake docs: PRIMARY KEY, UNIQUE and FOREIGN KEY are not enforced on standard tables (NOT NULL and CHECK are).
- Airflow does not run natively on Windows: `import airflow` in a Windows uv environment printed the
  "can be run on POSIX-compliant Operating Systems" warning and then crashed (OPENSSL_Uplink).

## Not verified
- Anything inside a real Snowflake account (connection form, worksheets, MERGE on Snowflake, dashboard tiles).
- The Airflow web UI by clicking (only the health endpoint and the CLI were checked).
