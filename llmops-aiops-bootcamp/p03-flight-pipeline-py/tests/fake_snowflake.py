# A local stand-in for snowflake.connector, backed by DuckDB (a small SQL database in one file).
# It runs the course's Snowflake SQL with a few dialect fixes, so you can test the MERGE and the
# dashboard queries without a Snowflake account. Not part of the course: written for this guide.
import re
import sys
import types

import duckdb

# Snowflake spelling -> DuckDB spelling (only what this project's SQL needs)
FIXES = [
    (r"%s", "?"),                                         # connector placeholder -> DuckDB placeholder
    (r"TO_TIMESTAMP\(\?\)", "CAST(? AS TIMESTAMP)"),      # text -> timestamp
    (r"CURRENT_TIMESTAMP\(\)", "CURRENT_TIMESTAMP"),      # DuckDB has no () here
    (r"USE SCHEMA (\w+)", r"USE FLIGHTS.\1"),             # schema lives inside database FLIGHTS
    (r"DATE\((\w+)\)", r"CAST(\1 AS DATE)"),              # DATE(ts) -> cast
    (r"\bTEXT\b", "VARCHAR"),
]


def to_duckdb(sql):
    for pattern, replacement in FIXES:
        sql = re.sub(pattern, replacement, sql, flags=re.I)
    return sql


class Warehouse:
    """One DuckDB file with database FLIGHTS attached, like the Snowflake account in the video."""

    def __init__(self, path):
        self.db = duckdb.connect()
        self.db.execute(f"ATTACH '{path}' AS FLIGHTS")

    def run(self, sql, params=None):
        return self.db.execute(to_duckdb(sql), params or [])


class FakeCursor:
    def __init__(self, warehouse, log):
        self.warehouse, self.log = warehouse, log

    def execute(self, sql, params=None):
        self.log.append(params)
        self.warehouse.run(sql, list(params) if params else None)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


class FakeConnection:
    def __init__(self, warehouse, kwargs):
        self.warehouse, self.kwargs, self.executed = warehouse, kwargs, []

    def cursor(self):
        return FakeCursor(self.warehouse, self.executed)

    def close(self):
        print(f"  [fake Snowflake] {len(self.executed)} MERGE statements run, connection closed")


def install(warehouse):
    """Puts a fake 'snowflake.connector' module in place before the script imports it."""
    module = types.ModuleType("snowflake.connector")

    def connect(**kwargs):
        shown = {k: ("***" if k == "password" else v) for k, v in kwargs.items()}
        print(f"  [fake Snowflake] connect({shown})")
        return FakeConnection(warehouse, kwargs)

    module.connect = connect
    package = types.ModuleType("snowflake")
    package.connector = module
    sys.modules["snowflake"] = package
    sys.modules["snowflake.connector"] = module
