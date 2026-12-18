"""Offline checks for the Kubernetes manifests (no cluster needed).

Run from the project folder:  uv run --with pyyaml python tools/check_manifests.py [folder]
- every file parses as YAML and every document has apiVersion, kind and metadata.name
- each Deployment/DaemonSet selector matches its pod template labels
- each Service selector finds a workload, and its targetPort is a port that workload's container opens
- the filebeat.yml text inside the ConfigMap parses too
"""
import pathlib
import sys

import yaml

# The project folder; pass another folder to check its YAML files instead.
ROOT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent
FILES = ["k8s-deployment.yaml", "filebeat.yaml", "logstash.yaml", "elasticsearch.yaml", "kibana.yaml"]
problems = 0
workloads, services = [], []


def problem(msg):
    global problems
    problems += 1
    print("  PROBLEM:", msg)


for name in FILES:
    path = ROOT / name
    if not path.exists():
        continue
    docs = [d for d in yaml.safe_load_all(path.read_text(encoding="utf-8")) if d]
    print(f"{name}: {len(docs)} objects")
    for d in docs:
        for key in ("apiVersion", "kind", "metadata"):
            if key not in d:
                problem(f"{name}: a document has no {key}")
        ns = d["metadata"].get("namespace", "default")
        where = "cluster-wide" if d["kind"].startswith("Cluster") else f"namespace={ns}"
        print(f"  {d['kind']:<21} {d['metadata']['name']:<24} {where}")
        if d["kind"] in ("Deployment", "DaemonSet"):
            sel = d["spec"]["selector"]["matchLabels"]
            labels = d["spec"]["template"]["metadata"]["labels"]
            if any(labels.get(k) != v for k, v in sel.items()):
                problem(f"{d['metadata']['name']}: selector {sel} does not match template labels {labels}")
            ports = {p["containerPort"] for c in d["spec"]["template"]["spec"]["containers"]
                     for p in c.get("ports", [])}
            workloads.append((ns, labels, ports, d["metadata"]["name"]))
        if d["kind"] == "Service":
            services.append((ns, d))
        if d["kind"] == "ConfigMap" and "filebeat.yml" in d.get("data", {}):
            inner = yaml.safe_load(d["data"]["filebeat.yml"])
            print("    filebeat.yml parses; output.logstash.hosts =", inner["output.logstash"]["hosts"])

for ns, svc in services:
    sel = svc["spec"]["selector"]
    match = [w for w in workloads if w[0] == ns and all(w[1].get(k) == v for k, v in sel.items())]
    if not match:
        problem(f"Service {svc['metadata']['name']} selects {sel} but no workload in {ns} has those labels")
        continue
    for p in svc["spec"]["ports"]:
        target = p.get("targetPort", p["port"])
        if target not in match[0][2]:
            problem(f"Service {svc['metadata']['name']} targetPort {target} is not opened by {match[0][3]}")
        else:
            kind = svc["spec"].get("type", "ClusterIP")
            print(f"Service {svc['metadata']['name']} ({kind}) port {p['port']} -> {match[0][3]}:{target} OK")

print("problems:", problems)
sys.exit(1 if problems else 0)
