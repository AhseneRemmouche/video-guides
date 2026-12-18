"""Fake LLM server for local runs: no API key, no cost, same answers every time.

It speaks two protocols on one port (default 18300):
  POST /inference             the TensorZero gateway API that app/agents.py and app/eval.py call
  POST /v1/chat/completions   the OpenAI API, so a real TensorZero container can use it as a provider
  GET  /calls                 how many LLM calls were answered (the smoke test uses it to see cache hits)

Env vars: FAKE_LLM_PORT (18300), FAKE_LLM_FAIL_FIRST (answer the first N calls with HTTP 503, to watch
retry.py work), FAKE_CRITIC_REJECT_FIRST (critic says NO the first N times, to watch the graph loop).
"""
import os
import uuid

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

app = FastAPI(title="Fake LLM (TensorZero + OpenAI shapes)")
state = {"calls": 0, "fail_left": int(os.environ.get("FAKE_LLM_FAIL_FIRST", "0")),
         "reject_left": int(os.environ.get("FAKE_CRITIC_REJECT_FIRST", "0"))}


def answer(prompt: str) -> str:
    """Pick a canned answer from the first words of the prompt the course code sends."""
    p = prompt.lower()
    if p.startswith("review this report"):                      # CriticAgent
        if state["reject_left"] > 0:
            state["reject_left"] -= 1
            return "NO - the analysis section repeats the findings."
        return "YES"
    if p.startswith("rate how relevant"):                       # eval_relevance
        return "SCORE: 9/10\nThe report stays on the topic."
    if p.startswith("does this research report contain"):       # eval_completeness
        return "SCORE: 8/10\nAll four sections are present."
    if p.startswith("check this report"):                       # eval_hallucination (1 = none)
        return "SCORE: 1/10\nNo suspicious claims found."
    if p.startswith("rate the overall quality"):                # eval_quality
        return "SCORE: 7/10\nClear structure. Some points could be more specific."
    if p.startswith("write a comprehensive"):                   # WriterAgent
        topic = prompt.split("'")[1] if "'" in prompt else "the topic"
        return (f"Executive Summary\n{topic} is moving fast; this fake report shows the structure only.\n\n"
                "Key Findings\n- Finding one (fake)\n- Finding two (fake)\n- Finding three (fake)\n\n"
                "Analysis\nThe findings point in the same direction (fake analysis).\n\n"
                "Conclusion\nWatch this space (fake conclusion).")
    if p.startswith("summarize these research findings"):       # SummarizeAgent
        return "- Fact one, condensed\n- Fact two, condensed\n- Fact three, condensed"
    if p.startswith("you are a research specialist"):           # SearchAgent
        return "1. Fact one\n2. Fact two\n3. Fact three\n4. Fact four\n5. Fact five"
    return "Fake answer."


def maybe_fail():
    state["calls"] += 1
    if state["fail_left"] > 0:
        state["fail_left"] -= 1
        return JSONResponse({"error": "fake provider outage"}, status_code=503)
    return None


@app.post("/inference")
async def inference(request: Request):
    body = await request.json()
    failed = maybe_fail()
    if failed:
        return failed
    prompt = body["input"]["messages"][-1]["content"]
    return {
        "inference_id": str(uuid.uuid4()),
        "episode_id": str(uuid.uuid4()),
        "variant_name": "primary",
        "content": [{"type": "text", "text": answer(prompt)}],
        "usage": {"input_tokens": len(prompt.split()), "output_tokens": 50},
    }


@app.post("/v1/chat/completions")
async def chat_completions(request: Request):
    body = await request.json()
    failed = maybe_fail()
    if failed:
        return failed
    prompt = next(m["content"] for m in reversed(body["messages"]) if m["role"] == "user")
    if isinstance(prompt, list):  # content parts
        prompt = " ".join(part.get("text", "") for part in prompt)
    return {
        "id": "chatcmpl-" + uuid.uuid4().hex[:12], "object": "chat.completion", "created": 0,
        "model": body.get("model", "fake"),
        "choices": [{"index": 0, "finish_reason": "stop",
                     "message": {"role": "assistant", "content": answer(prompt)}}],
        "usage": {"prompt_tokens": 10, "completion_tokens": 50, "total_tokens": 60},
    }


@app.get("/calls")
async def calls():
    return {"calls": state["calls"]}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("FAKE_LLM_PORT", "18300")), log_level="warning")
