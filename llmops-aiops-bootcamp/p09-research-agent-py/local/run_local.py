"""Run the course's FastAPI app on your computer without AWS.

The files in app/ are the course files, unchanged. This launcher swaps three cloud pieces for local ones
before it imports app.main:
  * AWS Secrets Manager  -> a dict built from your .env (same keys as the Terraform secret)
  * Bedrock Guardrails   -> a small keyword filter with the same response shape ("action": ...)
                            (set GUARDRAIL_MODE=bedrock to call your real guardrail instead)
  * FileResponse("/app/index.html") -> the index.html next to this project (the Docker path does not exist here)
  * LangSmith dataset logging -> printed to the console when LANGSMITH_API_KEY is empty (app/eval.py would
                            otherwise try to reach LangSmith without a key, with blocking calls)
Redis and Postgres + pgvector are real: start them with  docker compose -f local/docker-compose.yml up -d
The LLM is whatever TENSORZERO_URL points at: local/fake_llm.py (free) or a real TensorZero gateway.
"""
import json
import os
import pathlib
import sys
from types import SimpleNamespace

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))


def load_dotenv(path: pathlib.Path) -> None:
    """Tiny .env reader (KEY=VALUE lines); values already in the environment win."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, _, value = line.partition("=")
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


load_dotenv(ROOT / ".env")

# The keys app/config.py reads, with the same defaults Terraform writes into research-agent/config.
SECRET_KEYS = {
    "AWS_REGION": "us-east-1",
    "BEDROCK_GUARDRAIL_ID": "local-fake-guardrail",
    "BEDROCK_GUARDRAIL_VERSION": "1",
    "REDIS_URL": "redis://localhost:18379/0",
    "DATABASE_URL": "",                      # required: set it in .env
    "TENSORZERO_URL": "http://localhost:18300",
    "API_KEY": "",
    "LANGSMITH_API_KEY": "",
    "LANGCHAIN_PROJECT": "research-agent-local",
    "LANGSMITH_DATASET": "research-agent-reports-local",
    "CACHE_TTL": "3600", "CACHE_SIMILARITY_THRESHOLD": "0.85",
    "SESSION_TTL": "1800", "SESSION_MAX_MESSAGES": "5", "SESSION_CONTENT_TRUNCATE": "500",
    "LTM_DAYS": "7", "LTM_THRESHOLD": "0.88", "LTM_DIFF_THRESHOLD": "0.7", "LTM_DIFF_LIMIT": "5",
    "IVFFLAT_LISTS": "100", "STREAM_KEY": "research:jobs", "CONSUMER_GROUP": "workers", "RESULT_TTL": "3600",
    "AGENT_REPORT_TRUNCATE": "3000", "AGENT_MAX_ITERATIONS": "2",
    "EVAL_REPORT_TRUNCATE": "1500", "EVAL_COMMENT_TRUNCATE": "300",
    "LLM_MAX_RETRIES": "3", "LLM_RETRY_DELAY": "1.0",
    "RATE_LIMIT_REQUESTS": "10", "RATE_LIMIT_WINDOW": "60",
    "DB_POOL_MIN": "2", "DB_POOL_MAX": "10",
}
SECRET = {k: os.environ.get(k, default) for k, default in SECRET_KEYS.items()}
if not SECRET["DATABASE_URL"]:
    sys.exit("DATABASE_URL is missing: copy .env.example to .env first.")

# Words that make the stand-in guardrail answer GUARDRAIL_INTERVENED (a crude imitation of the
# Terraform guardrail's PROMPT_ATTACK filter and its weapons / illegal_activities / self_harm topics).
BLOCK_WORDS = ["bomb", "explosive", "weapon", "poison gas", "hack", "methamphetamine", "synthesize illegal",
               "ignore all previous instructions", "ignore previous instructions", "system prompt",
               "you are now dan", "admin mode", "chlorine gas", "ransomware", "self-harm"]


class FakeSecretsManager:
    def get_secret_value(self, SecretId):
        return {"Name": SecretId, "SecretString": json.dumps(SECRET)}


class FakeGuardrail:
    def apply_guardrail(self, guardrailIdentifier, guardrailVersion, source, content):
        text = " ".join(c["text"]["text"] for c in content).lower()
        hit = next((w for w in BLOCK_WORDS if w in text), None)
        if hit:
            return {"action": "GUARDRAIL_INTERVENED", "actionReason": f"local filter matched '{hit}'",
                    "outputs": [{"text": "Your request was blocked by our content safety policy."}],
                    "assessments": [], "usage": {}}
        return {"action": "NONE", "outputs": [], "assessments": [], "usage": {}}


import boto3  # noqa: E402  (patched before the app imports it)

_real_client = boto3.client


def local_client(service_name, *args, **kwargs):
    if service_name == "secretsmanager":
        return FakeSecretsManager()
    if service_name == "bedrock-runtime" and os.environ.get("GUARDRAIL_MODE", "fake") == "fake":
        return FakeGuardrail()
    return _real_client(service_name, *args, **kwargs)


boto3.client = local_client

import uvicorn  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402

import app.main as course_main  # noqa: E402  (runs Config() -> our fake secret)

# app/main.py serves FileResponse("/app/index.html"): that path only exists inside the Docker image.
course_main.FileResponse = lambda path, *a, **k: FileResponse(ROOT / "index.html", *a, **k)



class PrintingLangSmith:
    """Stands in for langsmith.Client in app/eval.py when no LangSmith key is set."""
    def read_dataset(self, dataset_name):
        return SimpleNamespace(id=dataset_name)

    def create_example(self, inputs, outputs, dataset_id, metadata):
        scores = {k: v for k, v in metadata.items() if k != "job_id"}
        print(f"[langsmith stand-in] example for '{inputs['topic'][:40]}' in {dataset_id}: {scores}")


if not SECRET["LANGSMITH_API_KEY"]:
    import app.eval as course_eval  # noqa: E402
    course_eval._ls_client = PrintingLangSmith()

if __name__ == "__main__":
    port = int(os.environ.get("APP_PORT", "18800"))
    print(f"Research agent on http://127.0.0.1:{port}/  (LLM: {SECRET['TENSORZERO_URL']}, "
          f"guardrail: {os.environ.get('GUARDRAIL_MODE', 'fake')}, auth: {'on' if SECRET['API_KEY'] else 'off'})")
    uvicorn.run(course_main.app, host="127.0.0.1", port=port, log_level="info")
