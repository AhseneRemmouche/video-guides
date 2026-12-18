"""Optional: one real review of the README's test diff with the Claude version of graph.py (4 small calls).

Needs ANTHROPIC_API_KEY in the environment (for example: uv run --env-file .env python tests/real_claude_review.py).
Langfuse keys are optional; without them tracing is simply off.
"""
import json
import os
import sys

try:  # corporate networks: use the operating system's certificate store if truststore is installed
    import truststore
    truststore.inject_into_ssl()
except ImportError:
    pass

sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
from conftest import load_service  # noqa: E402
from fakes import DIFF  # noqa: E402

graph = load_service("orchestrator", overlay=["fixes/claude", "fixes"])["graph"]
state = graph.build_graph().invoke({"diff": DIFF, "patterns": [], "findings": []})
merged = state["merged"]
print(f"{len(merged)} findings from {len({f['agent'] for f in merged})} agents (model {graph.MODEL})")
for f in merged:
    print(json.dumps({k: f.get(k) for k in ("agent", "file", "line", "severity", "message")}))
