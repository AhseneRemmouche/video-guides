"""Offline checks for the Kubernetes manifests: no cluster needed.

uv run python tools/check_manifests.py
- every file parses as YAML; every object has apiVersion, kind and metadata.name
- Deployment/DaemonSet selectors match their pod labels; each Service finds a workload and a container port
- the Secret name used by the app, the Filebeat -> Logstash -> Elasticsearch addresses and the Kibana nodePort are consistent
"""
import pathlib
import re
import sys

import yaml

ROOT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent
FILES = ["k8s-deployment.yaml", "filebeat.yaml", "logstash.yaml", "elasticsearch.yaml", "kibana.yaml"]
problems = 0
objects = []


def problem(msg):
    global problems
    problems += 1
    print("  PROBLEM:", msg)


for name in FILES:
    docs = [d for d in yaml.safe_load_all((ROOT / name).read_text(encoding="utf-8")) if d]
    print(f"{name}: {len(docs)} objects")
    for d in docs:
        if not all(k in d for k in ("apiVersion", "kind", "metadata")) or "name" not in d["metadata"]:
            problem(f"{name}: an object misses apiVersion, kind or metadata.name")
            continue
        ns = "cluster-wide" if d["kind"].startswith("Cluster") else d["metadata"].get("namespace", "default")
        print(f"  {d['apiVersion']:<30} {d['kind']:<22} {d['metadata']['name']:<24} {ns}")
        objects.append((ns, d))

workloads = [(ns, d) for ns, d in objects if d["kind"] in ("Deployment", "DaemonSet")]
for ns, d in workloads:
    sel = d["spec"]["selector"]["matchLabels"]
    labels = d["spec"]["template"]["metadata"]["labels"]
    if any(labels.get(k) != v for k, v in sel.items()):
        problem(f"{d['metadata']['name']}: selector {sel} does not match pod labels {labels}")

for ns, s in [(ns, d) for ns, d in objects if d["kind"] == "Service"]:
    sel = s["spec"]["selector"]
    match = [d for wns, d in workloads if wns == ns
             and all(d["spec"]["template"]["metadata"]["labels"].get(k) == v for k, v in sel.items())]
    if not match:
        problem(f"Service {s['metadata']['name']} selects nothing")
        continue
    ports = {p["containerPort"] for c in match[0]["spec"]["template"]["spec"]["containers"] for p in c.get("ports", [])}
    for p in s["spec"]["ports"]:
        p.setdefault("targetPort", p["port"])  # no targetPort (kibana.yaml) means "same as port"
        ok = p["targetPort"] in ports
        extra = f" nodePort {p['nodePort']}" if "nodePort" in p else ""
        print(f"Service {s['metadata']['name']} ({s['spec'].get('type', 'ClusterIP')}) {p['port']} -> "
              f"{match[0]['metadata']['name']}:{p['targetPort']}{extra} {'OK' if ok else 'NO SUCH CONTAINER PORT'}")
        if not ok:
            problem(f"{s['metadata']['name']}: targetPort {p['targetPort']} not opened by the container")
        if "nodePort" in p and not 30000 <= p["nodePort"] <= 32767:
            problem(f"{s['metadata']['name']}: nodePort {p['nodePort']} outside 30000-32767")

by_name = {(d["kind"], d["metadata"]["name"]): d for _, d in objects}
app = by_name[("Deployment", "streamlit-app")]["spec"]["template"]["spec"]["containers"][0]
print("streamlit-app reads its environment from Secret:", [e["secretRef"]["name"] for e in app.get("envFrom", [])],
      "(create it with kubectl create secret generic before applying)")
fb = yaml.safe_load(by_name[("ConfigMap", "filebeat-config")]["data"]["filebeat.yml"])
print("filebeat.yml parses; inputs:", [i["type"] + " " + ",".join(i["paths"]) for i in fb["filebeat.inputs"]],
      "-> output.logstash", fb["output.logstash"]["hosts"])
conf = by_name[("ConfigMap", "logstash-config")]["data"]["logstash.conf"]
beats_port = re.search(r"beats\s*{\s*port\s*=>\s*(\d+)", conf).group(1)
es_host = re.search(r'hosts\s*=>\s*\["([^"]+)"\]', conf).group(1)
index = re.search(r'index\s*=>\s*"([^"]+)"', conf).group(1)
print(f"logstash.conf: beats input port {beats_port} -> elasticsearch {es_host}, index {index}")
if not fb["output.logstash"]["hosts"][0].endswith(":" + beats_port):
    problem("Filebeat sends to a port Logstash does not listen on")
if not es_host.startswith("http://elasticsearch.logging.svc.cluster.local:9200"):
    problem("Logstash points to an unexpected Elasticsearch address")
images = sorted({c["image"] for _, d in workloads for c in d["spec"]["template"]["spec"]["containers"]})
print("images:", ", ".join(images))
print("problems:", problems)
sys.exit(1 if problems else 0)
