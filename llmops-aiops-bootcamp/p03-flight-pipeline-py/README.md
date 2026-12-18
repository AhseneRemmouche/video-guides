# Project 3: streaming flight data into a cloud data warehouse (Python)

Course: LLMOps And AIOps Bootcamp, Section 4 (lectures 23-31). Live flight positions from the free OpenSky
Network API go through an Apache Airflow 2.9.3 pipeline (bronze -> silver -> gold, the "medallion" layers)
and are merged into a Snowflake table that feeds a Snowflake dashboard. Airflow and its Postgres database
run on your computer with Docker Compose.

The files in `dags/`, `scripts/`, `docker-compose.yml` and `sql/` are the course's code (repository
data-guru0/AIRFLOW-SNOWFLAKE-PROJECT, commit 2b457b5), unchanged except for line endings.
`sql/q3_total_flights_fixed.sql`, `sql/q5_trend_by_window.sql`, `sql/cleanup.sql`, `tests/`, `fixtures/`,
`pyproject.toml` and `.vscode/` were added by the guide.

## Layout

```
dags/flight-pipeline.py          the DAG: bronze_ingest >> silver_transform >> gold_layer >> snowflake_load
scripts/bronze_layer.py          GET OpenSky, save raw JSON to data/bronze/
scripts/silver_layer.py          keep 4 columns, save CSV to data/silver/
scripts/gold_layer.py            group by country, save CSV to data/gold/
scripts/snowflake_implement.py   MERGE each gold row into FLIGHTS.FLIGHTS_SCHEMA.FLIGHT_TABLE
docker-compose.yml               postgres, airflow-init, airflow-webserver, airflow-scheduler
.env.example                     copy to .env and choose your own values
sql/                             Snowflake setup, dashboard queries, clean-up
tests/run_local.py               run the 4 task functions on your computer (no Docker, no Snowflake)
tests/dag_test_offline.py        run the real DAG inside the Airflow container (OpenSky + Snowflake faked)
fixtures/opensky_sample.json     300 real state vectors saved from OpenSky on 2026-12-15
```

## 1. Test the pipeline code locally (no Docker, no accounts)

```
uv sync
uv run python tests/run_local.py            # add --live to call OpenSky once instead of the fixture
```

Output goes to `local_airflow/` (a stand-in for `/opt/airflow`). In VS Code press F5 and pick
"Debug pipeline locally (fixture)".

## 2. Run Airflow as in the course

```
copy .env.example .env      (macOS/Linux: cp .env.example .env)   then edit the values
docker compose up -d        (the course types docker-compose up -d; both work)
```

Open http://localhost:8080 and log in with AIRFLOW_ADMIN_USER / AIRFLOW_ADMIN_PASSWORD from `.env`.
If port 8080 or 5432 is already used on your computer, change the left number in `ports:`
(for example `"18080:8080"`) and open that port instead.

Offline check of the real DAG inside the container (no OpenSky call, no Snowflake account):

```
docker compose cp tests airflow-scheduler:/opt/airflow/
docker compose cp fixtures airflow-scheduler:/opt/airflow/
docker compose cp sql airflow-scheduler:/opt/airflow/
docker compose exec airflow-scheduler python -m pip install duckdb
docker compose exec -w /opt/airflow airflow-scheduler python tests/dag_test_offline.py
```

## 3. Connect Snowflake (course lecture 30)

1. Snowflake worksheet: run `sql/create_database.sql`, `sql/create_schema.sql`, `sql/create_table.sql` one by one.
2. Airflow > Admin > Connections > +: Connection Id `flight_snowflake`, type Snowflake, Schema `FLIGHTS_SCHEMA`,
   Login/Password = your Snowflake user, Account = your account identifier, Warehouse `COMPUTE_WH`,
   Database `FLIGHTS`, Role `ACCOUNTADMIN`.
3. Switch the DAG on and trigger it. Build dashboard tiles from `sql/q*.sql`.

## 4. Clean up

- Snowflake: delete the dashboard, run `sql/cleanup.sql`.
- Docker: `docker compose down -v --rmi all` (containers, the Postgres volume and the images).
