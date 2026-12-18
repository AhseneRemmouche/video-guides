"""Real Celery + Redis run: does anything execute trigger_learning on the "learning" queue?

Needs the local Redis from README.md (docker run -p 56379:6379 redis:7-alpine).
Run:  uv run python tests/celery_learning_demo.py
"""
import os
import pathlib
import subprocess
import sys
import time

ROOT = pathlib.Path(__file__).resolve().parents[1]
REDIS = os.environ.get("REDIS_URL", "redis://localhost:56379/0")
SEP = ";" if sys.platform == "win32" else ":"


def send_one_task():
    code = ("import worker; r = worker.trigger_learning.apply_async(args=['octo/demo', "
            "'00000000-0000-0000-0000-000000000001'], queue='learning'); print('sent', r.id)")
    out = subprocess.run([sys.executable, "-c", code], cwd=ROOT / "services" / "webhook",
                         env={**os.environ, "REDIS_URL": REDIS}, capture_output=True, text=True, check=True)
    print(out.stdout.strip())


def run_learner_worker(pythonpath, seconds=40):
    env = {**os.environ, "REDIS_URL": REDIS, "PYTHONPATH": SEP.join(str(ROOT / p) for p in pythonpath)}
    cmd = [sys.executable, "-m", "celery", "-A", "worker", "worker", "--loglevel=info", "-Q", "learning", "--pool=solo"]
    p = subprocess.Popen(cmd, cwd=ROOT / pythonpath[0], env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    time.sleep(seconds)
    p.terminate()
    out, _ = p.communicate(timeout=30)
    keep = [l for l in out.splitlines() if any(w in l for w in ("unregistered", "eceived", "raised", "succeeded", "KeyError", "[tasks]", ". trigger", "ConnectError"))]
    print("\n".join(keep) or "(no task lines)")


print("== Course code: learner-worker with services/learner/worker.py")
send_one_task()
run_learner_worker(["services/learner"])
print("\n== Fixed: learner worker.py defines trigger_learning")
send_one_task()
run_learner_worker(["fixes/services/learner", "services/learner"])
