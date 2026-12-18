# Small stand-ins for the parts of Airflow that the four task functions use.
# They let you run and debug scripts/*.py on your own computer (Windows, macOS, Linux)
# without Docker, Airflow or Snowflake. Not part of the course: written for this guide.
import sys
import types
from datetime import datetime
from pathlib import Path

PROJECT = Path(__file__).resolve().parent.parent
LOCAL_AIRFLOW = PROJECT / "local_airflow"   # stands in for /opt/airflow inside the container


class FakeTaskInstance:
    """Keeps XComs in a dict, the way Airflow keeps them in its metadata database."""

    def __init__(self, store, task_id):
        self.store = store
        self.task_id = task_id

    def xcom_push(self, key, value):
        self.store[(self.task_id, key)] = value

    def xcom_pull(self, key, task_ids):
        return self.store.get((task_ids, key))


def make_context(store, task_id, window_start):
    """The few context values the scripts read: ti, ds_nodash, data_interval_start."""
    return {
        "ti": FakeTaskInstance(store, task_id),
        "ds_nodash": window_start.strftime("%Y%m%d"),
        "data_interval_start": window_start,
    }


def remapped_path_class():
    """A Path() replacement that sends /opt/airflow/... to ./local_airflow/..."""

    def LocalPath(*parts):
        text = str(Path(*parts)).replace("\\", "/")
        if text.startswith("/opt/airflow"):
            return LOCAL_AIRFLOW / text[len("/opt/airflow"):].lstrip("/")
        return Path(*parts)

    return LocalPath


def install_fake_basehook(connection):
    """Only used when Airflow is not installed (e.g. on Windows): BaseHook.get_connection."""
    try:
        import airflow.hooks.base  # noqa: F401  (real Airflow present: use it)
        return
    except Exception:
        pass
    base = types.ModuleType("airflow.hooks.base")

    class BaseHook:
        @staticmethod
        def get_connection(conn_id):
            print(f"  [fake Airflow] get_connection({conn_id!r})")
            return connection

    base.BaseHook = BaseHook
    sys.modules["airflow"] = types.ModuleType("airflow")
    sys.modules["airflow.hooks"] = types.ModuleType("airflow.hooks")
    sys.modules["airflow.hooks.base"] = base


class FakeConnection:
    """What the Admin > Connections form stores for flight_snowflake (placeholder values)."""
    login = "YOUR_SNOWFLAKE_USER"
    password = "not-a-real-password"
    extra_dejson = {"account": "myorg-myaccount", "warehouse": "COMPUTE_WH", "role": "ACCOUNTADMIN"}


def window(text):
    return datetime.strptime(text, "%Y-%m-%d %H:%M")
