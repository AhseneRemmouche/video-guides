"""Parse the Kubernetes and CircleCI YAML offline and check the parts that must match.

    uv run python tools/check_manifests.py
"""
import pathlib
import sys

import yaml

root = pathlib.Path(__file__).resolve().parent.parent
docs = [d for d in yaml.safe_load_all((root / "kubernetes-deployment.yaml").read_text()) if d]
kinds = [d["kind"] for d in docs]
dep = next(d for d in docs if d["kind"] == "Deployment")
svc = next(d for d in docs if d["kind"] == "Service")
c = dep["spec"]["template"]["spec"]["containers"][0]
problems = []
if dep["spec"]["selector"]["matchLabels"] != dep["spec"]["template"]["metadata"]["labels"]:
    problems.append("Deployment selector does not match the pod labels")
if svc["spec"]["selector"] != dep["spec"]["template"]["metadata"]["labels"]:
    problems.append("Service selector does not match the pod labels")
if svc["spec"]["ports"][0]["targetPort"] != c["ports"][0]["containerPort"]:
    problems.append("Service targetPort is not the container port")
secret = c["env"][0]["valueFrom"]["secretKeyRef"]
print("kubernetes:", kinds, "| image:", c["image"], "| secret:", secret["name"] + "/" + secret["key"],
      "| service:", svc["spec"]["type"], svc["spec"]["ports"][0]["port"], "->", svc["spec"]["ports"][0]["targetPort"])

ci = yaml.safe_load((root / ".circleci" / "config.yml").read_text())
jobs = ci["jobs"]
flow = ci["workflows"]["deploy_pipeline"]["jobs"]
order = [j if isinstance(j, str) else next(iter(j)) for j in flow]
for j in flow:
    if isinstance(j, dict):
        name, spec = next(iter(j.items()))
        for r in spec.get("requires", []):
            if r not in jobs:
                problems.append(f"{name} requires unknown job {r}")
env_used = sorted({v for v in ["GCLOUD_SERVICE_KEY", "GOOGLE_PROJECT_ID", "GKE_CLUSTER", "GOOGLE_COMPUTE_REGION"]
                   if v in (root / ".circleci" / "config.yml").read_text()})
print("circleci: version", ci["version"], "| jobs:", list(jobs), "| order:", " -> ".join(order))
print("circleci env vars used:", ", ".join(env_used))
if dep["metadata"]["name"] not in (root / ".circleci" / "config.yml").read_text():
    problems.append("rollout restart does not name the Deployment")
print("problems:", problems or "none")
sys.exit(1 if problems else 0)
