import pathlib

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent


def test_gitlab_ci_structure():
    ci = yaml.safe_load((ROOT / ".gitlab-ci.yml").read_text())
    assert ci["image"].startswith("google/cloud-sdk")
    assert ci["stages"] == ["checkout", "build", "deploy"]
    assert {ci[j]["stage"] for j in ("checkout_code", "build_docker_image", "deploy_to_gke")} == set(ci["stages"])
    build = ci["build_docker_image"]
    assert build["services"][0]["name"].startswith("docker:") and build["variables"]["DOCKER_HOST"] == "tcp://docker:2375"
    assert any("$CI_COMMIT_SHORT_SHA" in line for line in build["script"])
    assert any("kubectl apply -f kubernetes-deployment.yaml" in line for line in ci["deploy_to_gke"]["script"])
    deploy = ci["deploy_to_gke"]["script"]
    sed = next(i for i, line in enumerate(deploy) if line.startswith("sed -i"))
    apply = next(i for i, line in enumerate(deploy) if line.startswith("kubectl apply"))
    assert sed < apply  # the tag is written into the manifest before it is applied


def test_sed_line_puts_the_commit_tag_into_the_manifest(tmp_path):
    import subprocess, shutil
    ci = yaml.safe_load((ROOT / ".gitlab-ci.yml").read_text())
    line = next(l for l in ci["deploy_to_gke"]["script"] if l.startswith("sed -i"))
    bash = shutil.which("bash")
    if not bash:
        import pytest
        pytest.skip("bash not available")
    shutil.copy(ROOT / "kubernetes-deployment.yaml", tmp_path / "kubernetes-deployment.yaml")
    env = {"IMAGE": ci["variables"]["IMAGE"], "CI_COMMIT_SHORT_SHA": "1a2b3c4d", "PATH": __import__("os").environ["PATH"]}
    subprocess.run([bash, "-c", line], cwd=tmp_path, env=env, check=True)
    dep = next(yaml.safe_load_all((tmp_path / "kubernetes-deployment.yaml").read_text()))
    assert dep["spec"]["template"]["spec"]["containers"][0]["image"].endswith("/llmops-app:1a2b3c4d")


def test_manifest_matches_ci_and_dockerfile():
    ci = yaml.safe_load((ROOT / ".gitlab-ci.yml").read_text())
    docs = list(yaml.safe_load_all((ROOT / "kubernetes-deployment.yaml").read_text()))
    dep, svc = docs
    assert dep["kind"] == "Deployment" and svc["kind"] == "Service"
    v = ci["variables"]
    c = dep["spec"]["template"]["spec"]["containers"][0]
    assert c["image"].startswith(f"{v['REGISTRY']}/{v['PROJECT_ID']}/{v['REPO']}/{v['IMAGE']}:")
    assert c["name"] == v["IMAGE"]
    assert c["ports"][0]["containerPort"] == svc["spec"]["ports"][0]["targetPort"] == 8501
    assert "EXPOSE 8501" in (ROOT / "Dockerfile").read_text()
    assert dep["spec"]["selector"]["matchLabels"] == dep["spec"]["template"]["metadata"]["labels"] == svc["spec"]["selector"]
    ref = c["env"][0]["valueFrom"]["secretKeyRef"]
    assert (ref["name"], ref["key"]) == ("llmops-secrets", "GROQ_API_KEY")
    assert svc["spec"]["type"] == "LoadBalancer"
    assert c["readinessProbe"]["httpGet"]["path"] == "/_stcore/health"
