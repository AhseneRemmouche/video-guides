"""Parse the Kubernetes and Argo CD YAML and cross-check names, labels and ports. No cluster needed.

Run from the project folder:  uv run python tools/check_manifests.py
"""
import pathlib
import yaml

root = pathlib.Path.cwd()
dep = yaml.safe_load((root / "manifests/deployment.yaml").read_text())
svc = yaml.safe_load((root / "manifests/service.yaml").read_text())
app = yaml.safe_load((root / "argocd/application.yaml").read_text())

c = dep["spec"]["template"]["spec"]["containers"][0]
print("Deployment:", dep["metadata"]["name"], "| replicas:", dep["spec"]["replicas"], "| image:", c["image"])
print("Service:   ", svc["metadata"]["name"], "| type:", svc["spec"]["type"], "| port:", svc["spec"]["ports"][0]["port"],
      "-> targetPort:", svc["spec"]["ports"][0]["targetPort"])
labels = dep["spec"]["template"]["metadata"]["labels"]
checks = {
    "selector.matchLabels == pod labels": dep["spec"]["selector"]["matchLabels"] == labels,
    "Service selector finds the pods": all(labels.get(k) == v for k, v in svc["spec"]["selector"].items()),
    "targetPort == containerPort 8501": svc["spec"]["ports"][0]["targetPort"] == c["ports"][0]["containerPort"] == 8501,
    "GROQ_API_KEY comes from Secret groq-api-secret": c["env"][0]["valueFrom"]["secretKeyRef"] == {"name": "groq-api-secret", "key": "GROQ_API_KEY"},
    "Argo CD app watches the manifests folder of main": (app["spec"]["source"]["path"], app["spec"]["source"]["targetRevision"]) == ("manifests", "main"),
    "Argo CD deploys into namespace argocd (where the Secret is)": app["spec"]["destination"]["namespace"] == "argocd",
    "automated sync with selfHeal": app["spec"]["syncPolicy"]["automated"].get("selfHeal") is True,
}
for name, ok in checks.items():
    print("OK " if ok else "BAD", name)
