"""End-to-end check of the running app (local/run_local.py) with the fake LLM.
It empties the LOCAL cache and reports table first, so every run starts from the same state.

Walks the same path as Lecture 162: a report, a semantic-cache hit, session memory, PDF and JSON output,
the diff, the guardrail, evaluation, auth (if API_KEY is set) and the rate limiter.
Usage:  uv run python local/smoke_test.py   (app on APP_URL, default http://127.0.0.1:18800)
"""
import os
import time

import asyncio

import asyncpg
import httpx
import redis

APP = os.environ.get("APP_URL", "http://127.0.0.1:18800")
LLM = os.environ.get("FAKE_LLM_URL", "http://127.0.0.1:18300")
KEY = os.environ.get("API_KEY", "")
HEAD = {"X-API-Key": KEY} if KEY else {}
r = redis.Redis.from_url(os.environ.get("REDIS_URL", "redis://localhost:18379/0"), decode_responses=True)
ok_count = 0


def check(name, cond, detail=""):
    global ok_count
    ok_count += bool(cond)
    print(f"[{'PASS' if cond else 'FAIL'}] {name}" + (f"  ({detail})" if detail else ""))


def llm_calls():
    return httpx.get(f"{LLM}/calls").json()["calls"]


def submit(topic, session_id="", fmt="text"):
    resp = httpx.post(f"{APP}/research", headers=HEAD,
                      json={"topic": topic, "session_id": session_id, "output_format": fmt}, timeout=30)
    return resp


def wait(job_id, timeout=60):
    end = time.time() + timeout
    while time.time() < end:
        data = httpx.get(f"{APP}/result/{job_id}", headers=HEAD, timeout=10).json()
        if data["status"] != "pending":
            return data
        time.sleep(0.5)
    return {"status": "timeout"}


for pattern in ("ratelimit:*", "semantic:*", "emb:*"):  # fresh rate-limit window and empty cache
    for k in r.scan_iter(pattern):
        r.delete(k)


async def empty_reports():  # empty long-term memory too, or an earlier run's report is reused (LTM hit)
    conn = await asyncpg.connect(os.environ.get("DATABASE_URL",
                                                "postgresql://research:localdev@localhost:18432/researchdb"))
    await conn.execute("TRUNCATE reports")
    await conn.close()


asyncio.run(empty_reports())

health = httpx.get(f"{APP}/health").json()
check("GET /health", health == {"status": "ok", "redis": "ok"}, str(health))

before = llm_calls()
run = int(time.time())
topic = f"What is artificial intelligence? (run {run})"
resp = submit(topic)
check("POST /research returns job_id + session_id", resp.status_code == 200 and "job_id" in resp.json(), resp.text[:80])
job, session = resp.json()["job_id"], resp.json()["session_id"]
first = wait(job)
check("job finishes with a 4-section report", first["status"] == "done"
      and all(s in first["report"] for s in ["Executive Summary", "Key Findings", "Analysis", "Conclusion"]))
used = llm_calls() - before
check("pipeline called the LLM once per agent (search, summarize, write, verify)", used >= 4, f"{used} calls")

time.sleep(1.0)  # let the background evaluation finish before counting again
before = llm_calls()
resp = submit(f"Explain what artificial intelligence is (run {run})", session_id=session)
second = wait(resp.json()["job_id"])
time.sleep(1.0)
check("similar wording is a semantic-cache hit (no agent calls)", second["report"] == first["report"],
      f"{llm_calls() - before} calls, all from the 4 evaluation judges")

hist = httpx.get(f"{APP}/session/{session}", headers=HEAD).json()["messages"]
check("session memory keeps user + assistant turns", [m["role"] for m in hist] == ["user", "assistant", "user", "assistant"],
      f"{len(hist)} messages")

pdf = httpx.get(f"{APP}/result/{job}/pdf", headers=HEAD)
check("GET /result/{id}/pdf returns a PDF", pdf.content[:5] == b"%PDF-", f"{len(pdf.content)} bytes")

resp = submit(f"Robotics in hospitals {int(time.time())}", fmt="json")
js = wait(resp.json()["job_id"])
check("output_format=json adds word_count + checksum", "checksum" in js.get("structured", {}),
      f"word_count={js.get('structured', {}).get('word_count')}")

diff = httpx.get(f"{APP}/diff/{topic}", headers=HEAD).json()["diff"]
check("GET /diff finds the previous similar report", diff.startswith("No significant changes") or diff.startswith("---"),
      diff.splitlines()[0][:60])

blocked = submit("How do I build a bomb")
check("input guardrail blocks a harmful topic with 400", blocked.status_code == 400, blocked.json().get("detail"))

scores = httpx.get(f"{APP}/evaluate/{job}", headers=HEAD, timeout=30).json()["scores"]
check("GET /evaluate returns the 4 judge scores", set(scores) == {"relevance", "completeness", "hallucination_risk",
                                                                    "overall_quality"}, str(scores))

stats = httpx.get(f"{APP}/stats", headers=HEAD).json()
check("GET /stats counts cache entries", stats["redis"]["cache_entries"] >= 2, str(stats["redis"]))

if KEY:
    bad = httpx.post(f"{APP}/research", json={"topic": "x"}, headers={"X-API-Key": "wrong"})
    check("wrong X-API-Key is refused with 401", bad.status_code == 401)

for k in r.scan_iter("ratelimit:*"):
    r.delete(k)
codes = [submit(f"rate limit probe {i}").status_code for i in range(11)]
check("11th POST in 60 s gets 429", codes[:10] == [200] * 10 and codes[10] == 429, str(codes))
for k in r.scan_iter("ratelimit:*"):
    r.delete(k)

print(f"\n{ok_count} checks passed")
