"""Small experiments that check what the lectures say about the course code (no LLM, no AWS calls).

Needs the local Redis and Postgres from local/docker-compose.yml, and the app started once (it creates the
reports table). Usage:  uv run python local/checks.py
"""
import asyncio
import json
import os
import subprocess
import sys
from types import SimpleNamespace

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import boto3
import numpy as np
from botocore.stub import Stubber


def title(text):
    print(f"\n== {text}")


# 1. retry.py: how long does it wait between attempts?
async def check_retry():
    from app import retry
    waits, attempts = [], []
    real_sleep = retry.asyncio.sleep

    async def fake_sleep(seconds):
        waits.append(seconds)

    async def always_fails():
        attempts.append(1)
        raise ConnectionError("provider down")

    retry.asyncio.sleep = fake_sleep
    try:
        await retry.with_retry(always_fails, max_retries=3, delay=1.0)
    except ConnectionError:
        pass
    finally:
        retry.asyncio.sleep = real_sleep
    print(f"attempts={len(attempts)} waits={waits} -> the 4 s wait never happens with max_retries=3")


# 2. config.py + guardrails.py: are the boto3 calls valid for this boto3 version? (Stubber validates params)
def check_boto_shapes():
    import app.config as config_mod
    import app.guardrails as guard_mod
    secret = {"BEDROCK_GUARDRAIL_ID": "gr-123", "BEDROCK_GUARDRAIL_VERSION": "1", "REDIS_URL": "redis://x",
              "DATABASE_URL": "postgresql://x", "TENSORZERO_URL": "http://localhost:3000"}
    sm = boto3.client("secretsmanager", region_name="us-east-1", aws_access_key_id="x", aws_secret_access_key="x")
    with Stubber(sm) as stub:
        stub.add_response("get_secret_value", {"Name": "research-agent/config", "SecretString": json.dumps(secret)},
                          {"SecretId": "research-agent/config"})
        real = config_mod.boto3.client
        config_mod.boto3.client = lambda *a, **k: sm
        config_mod._load_secret.cache_clear()
        cfg = config_mod.Config()
        cfg2 = config_mod.Config()          # second Config(): lru_cache, no second AWS call
        config_mod.boto3.client = real
        stub.assert_no_pending_responses()
    print(f"get_secret_value params valid; Config() twice -> 1 AWS call (lru_cache); "
          f"rate limit default {cfg2.rate_limit_requests}/{cfg2.rate_limit_window}s")

    br = boto3.client("bedrock-runtime", region_name="us-east-1", aws_access_key_id="x", aws_secret_access_key="x")
    with Stubber(br) as stub:
        for action in ("GUARDRAIL_INTERVENED", "NONE"):
            stub.add_response("apply_guardrail",
                              {"usage": {"topicPolicyUnits": 1, "contentPolicyUnits": 1, "wordPolicyUnits": 1,
                                         "sensitiveInformationPolicyUnits": 1,
                                         "sensitiveInformationPolicyFreeUnits": 0,
                                         "contextualGroundingPolicyUnits": 0},
                               "action": action, "outputs": [], "assessments": []},
                              {"guardrailIdentifier": "gr-123", "guardrailVersion": "1", "source": "INPUT",
                               "content": [{"text": {"text": "some topic"}}]})
        real = guard_mod.boto3.client
        guard_mod.boto3.client = lambda *a, **k: br
        r1 = asyncio.run(guard_mod.validate_input(cfg, "some topic"))
        r2 = asyncio.run(guard_mod.validate_input(cfg, "some topic"))
        guard_mod.boto3.client = real
    print(f"apply_guardrail params valid; INTERVENED -> {r1}; NONE -> {r2}")


# 3. cache.py: which wordings from Lecture 162 pass the 0.85 cosine threshold?
def check_similarity():
    from app.cache import _cosine_similarity, _embed
    base = "What is artificial intelligence?"
    for other in ["Explain what artificial intelligence is", "Tell me about artificial intelligence",
                  "What is AI?", "What is artificial intelligence", "History of the Roman empire"]:
        s = _cosine_similarity(_embed(base), _embed(other))
        print(f"{s:.3f}  {'HIT ' if s >= 0.85 else 'miss'}  '{other}'")
    print(f"embedding size: {len(_embed(base))}")


# 4. cache.py builds keys with hash(): does it change between processes?
def check_hash():
    code = "print(abs(hash('What is AI?')))"
    values = {subprocess.run([sys.executable, "-c", code], capture_output=True, text=True).stdout.strip()
              for _ in range(3)}
    print(f"3 processes -> {len(values)} different cache keys for the same topic (PYTHONHASHSEED randomisation)")


# 5. queue.py: does XACK remove the job from the stream?
async def check_streams():
    import redis.asyncio as aioredis
    from app import queue
    r = await aioredis.from_url(os.environ.get("REDIS_URL", "redis://localhost:18379/0"), decode_responses=True)
    cfg = SimpleNamespace(stream_key="check:jobs", consumer_group="workers", consumer_name="w1", result_ttl=60)
    await r.delete("check:jobs")
    await queue.ensure_group(r, cfg)
    await queue.ensure_group(r, cfg)          # second call: BUSYGROUP error swallowed
    await queue.push_job(r, cfg, "topic", "s1", "text")
    jobs = await queue.consume_jobs(r, cfg)
    pending_before = (await r.xpending("check:jobs", "workers"))["pending"]
    await queue.ack_job(r, cfg, jobs[0]["msg_id"])
    pending_after = (await r.xpending("check:jobs", "workers"))["pending"]
    print(f"pending {pending_before} -> {pending_after} after XACK, but XLEN is still {await r.xlen('check:jobs')}"
          " (the entry stays until XDEL/XTRIM)")
    await r.delete("check:jobs")
    await r.aclose()


# 6. agents.py: what happens when the critic never says YES?
async def check_critic_loop():
    from app import agents
    calls = []

    async def fake_tz(config, function_name, message):
        calls.append(message.split()[0:2])
        return "NO, not good enough" if message.startswith("Review this report") else f"text from {function_name}"

    agents._tz_call = fake_tz
    cfg = SimpleNamespace(agent_max_iterations=2, agent_report_truncate=3000)
    graph = agents.build_graph(cfg)
    final = await graph.ainvoke(agents.ResearchState(topic="t", session_id="s", session_history=[], ltm_context="",
                                                     search_results=[], summaries=[], report="", verified=False,
                                                     error="", iterations=0))
    print(f"LLM calls={len(calls)} iterations={final['iterations']} verified={final['verified']} "
          f"report returned={bool(final['report'])} error='{final['error']}'")


# 7. eval.py: how are judge answers turned into scores?
def check_parse_score():
    from app.eval import _parse_score
    for text in ["SCORE: 8/10\nGood.", "score: 7.5 / 10", "I would give it 8 out of 10", "SCORE: 9"]:
        print(f"{_parse_score(text):.2f}  <- {text!r}")


# 8. memory.py: is the ivfflat index used by the similarity queries?
async def check_pgvector():
    import asyncpg
    conn = await asyncpg.connect(os.environ.get("DATABASE_URL",
                                                "postgresql://research:localdev@localhost:18432/researchdb"))
    a, b = np.random.default_rng(1).random(384), np.random.default_rng(2).random(384)
    dist = await conn.fetchval("SELECT $1::vector <=> $2::vector", str(a.tolist()), str(b.tolist()))
    cos = float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)))
    print(f"<=> returns cosine DISTANCE: 1 - {dist:.4f} = {1 - dist:.4f}; numpy cosine similarity = {cos:.4f}")
    v = str([0.1] * 384)
    for name, sql in [
        ("ltm_search (course)", "SELECT id FROM reports WHERE 1 - (embedding <=> $1::vector) > 0.88 "
                                "ORDER BY 1 - (embedding <=> $1::vector) DESC LIMIT 1"),
        ("ORDER BY distance ASC", "SELECT id FROM reports ORDER BY embedding <=> $1::vector LIMIT 1"),
    ]:
        await conn.execute("SET enable_seqscan = off")  # make the planner use the index if it can
        plan = "\n".join(r[0] for r in await conn.fetch("EXPLAIN " + sql, v))
        print(f"{name}: {'uses reports_embedding_idx' if 'reports_embedding_idx' in plan else 'cannot use the ivfflat index'}")
    rows = await conn.fetchval("SELECT count(*) FROM reports")
    print(f"reports rows: {rows} (ivfflat with lists=100 was built on an empty table at startup)")
    await conn.close()


if __name__ == "__main__":
    title("1. retry.py waits"); asyncio.run(check_retry())
    title("2. boto3 call shapes (botocore Stubber)"); check_boto_shapes()
    title("3. semantic cache threshold 0.85 (all-MiniLM-L6-v2)"); check_similarity()
    title("4. cache keys from hash()"); check_hash()
    title("5. Redis Streams XACK"); asyncio.run(check_streams())
    title("6. critic loop"); asyncio.run(check_critic_loop())
    title("7. judge score parsing"); check_parse_score()
    title("8. pgvector distance and index use"); asyncio.run(check_pgvector())
