# Saves a small real OpenSky snapshot for the local tests: one API call (4 anonymous credits),
# then every Nth aircraft so the file stays small. Run: uv run python tests/make_fixture.py
import json
from pathlib import Path

import requests

OUT = Path(__file__).resolve().parent.parent / "fixtures" / "opensky_sample.json"
KEEP = 300

response = requests.get("https://opensky-network.org/api/states/all", timeout=30)
response.raise_for_status()
data = response.json()
states = data["states"]
step = max(1, len(states) // KEEP)
sample = {"time": data["time"], "states": states[::step][:KEEP]}

OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(sample))
print(f"{len(states)} aircraft received, {len(sample['states'])} saved to {OUT.name}")
print("values per aircraft:", sorted({len(s) for s in sample["states"]}))
