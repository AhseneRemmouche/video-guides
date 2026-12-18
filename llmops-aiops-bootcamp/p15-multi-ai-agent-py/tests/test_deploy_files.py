"""Offline checks of the deployment files: no Jenkins, SonarQube or AWS needed."""
import json
import pathlib
import re

import boto3
from botocore.stub import Stubber

ROOT = pathlib.Path(__file__).resolve().parent.parent


def test_task_definition_is_valid_for_the_ecs_api():
    td = json.loads((ROOT / "deploy/task-definition.json").read_text())
    ecs = boto3.client("ecs", region_name="us-east-1", aws_access_key_id="x", aws_secret_access_key="x")
    with Stubber(ecs) as stub:          # botocore checks every parameter against the ECS API model; nothing is sent
        stub.add_response("register_task_definition", {"taskDefinition": {"family": td["family"], "revision": 1}})
        out = ecs.register_task_definition(**td)
    assert out["taskDefinition"]["revision"] == 1
    ports = {p["containerPort"] for p in td["containerDefinitions"][0]["portMappings"]}
    exposed = {int(p) for p in re.findall(r"^EXPOSE (\d+)", (ROOT / "Dockerfile").read_text(), re.M)}
    assert ports == exposed == {8501, 9999}
    assert td["cpu"] == "2048" and td["memory"] == "6144"           # 2 vCPU / 6 GB, as in lecture 255
    assert "environment" not in td["containerDefinitions"][0]        # keys come from SSM, not plain text


def test_jenkinsfile_stages_and_names():
    jf = (ROOT / "Jenkinsfile").read_text()
    assert jf.count("{") == jf.count("}")
    assert re.findall(r"stage\('([^']+)'\)", jf) == [
        "Cloning Github repo to Jenkins", "SonarQube Analysis",
        "Build and Push Docker Image to ECR", "Deploy to ECS Fargate"]
    assert set(re.findall(r"credentialsId: '([^']+)'", jf)) == {"github-token", "sonarqube-token", "aws-token"}
    assert "tool 'Sonarqube'" in jf and "withSonarQubeEnv('Sonarqube')" in jf   # names from Manage Jenkins
    assert "-Dsonar.token=" in jf and "sonar.login" not in jf
    sonar_stage = jf.split("stage('SonarQube Analysis')")[1].split("stage(")[0]
    assert "sh '''" in sonar_stage and '"""' not in sonar_stage   # the shell, not Groovy, expands the token


def test_sonar_properties():
    props = dict(l.split("=", 1) for l in (ROOT / "sonar-project.properties").read_text().splitlines()
                 if l and not l.startswith("#"))
    assert props["sonar.projectKey"] == "LLMOPS" and props["sonar.sources"] == "app"


def test_secrets_stay_out_of_git_and_image():
    for name in (".gitignore", ".dockerignore"):
        assert ".env" in (ROOT / name).read_text().split()
