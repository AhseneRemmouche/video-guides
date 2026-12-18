"""Parse every Kubernetes/Prometheus YAML and check that names, labels and ports line up."""
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]


def load(path):
    return [d for d in yaml.safe_load_all((ROOT / path).read_text()) if d]


def pairs(path):
    docs = load(path)
    dep = next(d for d in docs if d["kind"] == "Deployment")
    svc = next(d for d in docs if d["kind"] == "Service")
    return dep, svc


def check_pair(dep, svc):
    labels = dep["spec"]["template"]["metadata"]["labels"]
    assert dep["spec"]["selector"]["matchLabels"].items() <= labels.items()
    assert svc["spec"]["selector"].items() <= labels.items()
    container_port = dep["spec"]["template"]["spec"]["containers"][0]["ports"][0]["containerPort"]
    assert svc["spec"]["ports"][0]["targetPort"] == container_port
    assert dep["metadata"].get("namespace") == svc["metadata"].get("namespace")
    return container_port


def test_flask_deployment():
    dep, svc = pairs("flask-deployment.yaml")
    assert check_pair(dep, svc) == 5000
    c = dep["spec"]["template"]["spec"]["containers"][0]
    assert c["image"] == "flask-app:latest" and c["imagePullPolicy"] == "IfNotPresent"
    assert c["envFrom"][0]["secretRef"]["name"] == "llmops-secrets"
    assert svc["spec"]["type"] == "LoadBalancer" and svc["spec"]["ports"][0]["port"] == 80


def test_prometheus_deployment_and_configmap():
    dep, svc = pairs("prometheus/prometheus-deployment.yaml")
    assert check_pair(dep, svc) == 9090
    assert svc["spec"]["type"] == "NodePort" and svc["spec"]["ports"][0]["nodePort"] == 32001
    spec = dep["spec"]["template"]["spec"]
    assert spec["volumes"][0]["configMap"]["name"] == "prometheus-config"
    assert spec["containers"][0]["volumeMounts"][0]["mountPath"] == "/etc/prometheus"
    for path in ["prometheus/prometheus-configmap.yaml", "k8s-extra/prometheus-configmap-cluster-dns.yaml"]:
        (cm,) = load(path)
        assert cm["kind"] == "ConfigMap" and cm["metadata"]["namespace"] == "monitoring"
        prom = yaml.safe_load(cm["data"]["prometheus.yml"])
        jobs = {j["job_name"]: j for j in prom["scrape_configs"]}
        assert set(jobs) == {"prometheus", "flask-app"}
        assert jobs["flask-app"]["metrics_path"] == "/metrics"
        assert prom["global"]["scrape_interval"] == "15s"


def test_grafana_deployment():
    dep, svc = pairs("grafana/grafana-deployment.yaml")
    assert check_pair(dep, svc) == 3000
    assert svc["spec"]["ports"][0]["nodePort"] == 32000
