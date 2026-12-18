"""One real Claude call and one real Gemini call with the saved video details (costs a fraction of a cent).

Run: uv run --env-file .env python tests/run_claude_real.py [claude|gemini ...]
"""
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from src.core.seo_engine_claude import SEOEngine

META = {"title": "Learn Docker in 12 Minutes", "duration": 725, "platform": "Youtube"}

for provider in sys.argv[1:] or ["claude", "gemini"]:
    start = time.time()
    data = SEOEngine(provider=provider).generate(META)
    print(f"{provider}: {len(data['tags'])} tags, {len(data['timestamps'])} timestamps, "
          f"{len(data['flaws'])} flaws, {time.time() - start:.1f} s")
    print("  tags:", ", ".join(data["tags"][:5]), "...")
    print("  first and last timestamp:", data["timestamps"][0], data["timestamps"][-1])
    print("  first flaw:", data["flaws"][0]["issue"])
