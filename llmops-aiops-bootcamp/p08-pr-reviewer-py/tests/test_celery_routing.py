"""Celery wiring: which worker can run which task.

Each check runs in a fresh Python process, the way each worker pod imports only its own worker.py.
(Celery registers @app.task tasks as "shared", so importing two worker modules in one process would mix them.)
"""
import json
import subprocess
import sys

from conftest import ROOT

PROBE = ("import json, worker; print(json.dumps({'tasks': sorted(k for k in worker.app.tasks "
         "if not k.startswith('celery.')), 'routes': worker.app.conf.task_routes}))")


def probe(*dirs):
    path = ";".join(str(ROOT / d) for d in dirs) if sys.platform == "win32" else ":".join(str(ROOT / d) for d in dirs)
    out = subprocess.run([sys.executable, "-c", PROBE], capture_output=True, text=True, check=True,
                         env={"PYTHONPATH": path, "SYSTEMROOT": __import__("os").environ.get("SYSTEMROOT", "")})
    return json.loads(out.stdout)


def test_webhook_worker_defines_both_tasks():
    info = probe("services/webhook")
    assert info["tasks"] == ["analyze_pr", "trigger_learning"]
    assert info["routes"] == {"analyze_pr": {"queue": "webhook"}, "trigger_learning": {"queue": "learning"}}


def test_learner_worker_defines_no_task():
    """learner-worker.yaml runs `celery -A worker worker -Q learning` with THIS module: no trigger_learning task."""
    assert probe("services/learner")["tasks"] == []


def test_fixed_learner_worker():
    assert probe("fixes/services/learner", "services/learner")["tasks"] == ["trigger_learning"]
