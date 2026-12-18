"""Run the course's Lambda handler locally against GuardDuty-shaped EventBridge events.

boto3's SNS client is stubbed (botocore Stubber), so nothing is sent to AWS.
"""
import copy, importlib.util, json, os, sys
from botocore.stub import Stubber, ANY

sys.stdout.reconfigure(encoding="utf-8")  # the alert text contains an emoji; Windows consoles default to cp1252

os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")
os.environ["AWS_ACCESS_KEY_ID"] = "testing"
os.environ["AWS_SECRET_ACCESS_KEY"] = "testing"
TOPIC = "arn:aws:sns:us-east-1:123456789012:project_topic"

spec = importlib.util.spec_from_file_location("lambda_function", sys.argv[1])
lf = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lf)

BASE = {
    "version": "0", "id": "c8c4daa7-a20c-2f03-0070-b7393dd542ad",
    "detail-type": "GuardDuty Finding", "source": "aws.guardduty",
    "account": "123456789012", "time": "2026-12-15T05:34:10Z", "region": "us-east-1",
    "resources": [],
    "detail": {
        "schemaVersion": "2.0", "accountId": "123456789012", "region": "us-east-1",
        "type": "Trojan:EC2/BlackholeTraffic", "severity": 5,
        "title": "EC2 instance i-99999999 is communicating with a black hole IP address.",
        "description": "EC2 instance i-99999999 is communicating with a black hole IP address.",
        "resource": {
            "resourceType": "Instance",
            "instanceDetails": {
                "instanceId": "i-99999999",
                "iamInstanceProfile": {"arn": "arn:aws:iam::123456789012:example/instance/profile", "id": "GeneratedFindingInstanceProfileId"},
                "networkInterfaces": [{"publicIp": "198.51.100.0", "privateIpAddress": "10.0.0.1"}],
            },
        },
        "service": {
            "serviceName": "guardduty", "eventFirstSeen": "2026-12-15T05:33:57.000Z",
            "action": {"actionType": "NETWORK_CONNECTION", "networkConnectionAction": {
                "remoteIpDetails": {"ipAddressV4": "198.51.100.0"},
                "remotePortDetails": {"port": 80, "portName": "HTTP"}}},
            "additionalInfo": {"sample": True},
        },
    },
}

def run(label, event, env=True):
    if env:
        os.environ["SNS_TOPIC_ARN"] = TOPIC
    else:
        os.environ.pop("SNS_TOPIC_ARN", None)
    captured = {}
    with Stubber(lf.sns) as stub:
        if env:
            stub.add_response("publish", {"MessageId": "m-1"}, {"TopicArn": TOPIC, "Subject": ANY, "Message": ANY})
        orig = lf.sns.publish
        def spy(**kw):
            captured.update(kw)
            return orig(**kw)
        lf.sns.publish = spy
        try:
            result = lf.lambda_handler(event, None)
        finally:
            lf.sns.publish = orig
    print(f"===== {label}")
    print("return:", json.dumps(result))
    if captured:
        print("Subject:", captured["Subject"])
        print("Message:" + captured["Message"])

run("1 Trojan sample (severity 5)", BASE)
e = copy.deepcopy(BASE); d = e["detail"]
d.update(type="CryptoCurrency:EC2/BitcoinTool.B", severity=8, description="EC2 instance i-99999999 is querying a domain name that is associated with Bitcoin-related activity.")
run("2 CryptoCurrency sample (severity 8)", e)
e = copy.deepcopy(BASE); e["detail"].update(type="Recon:EC2/Portscan", severity=9.5)
run("3 Critical score 9.5 -> label?", e)
e = copy.deepcopy(BASE); e["detail"]["service"]["eventFirstSeen"] = "2026-12-15T05:33:57Z"
run("4 time without milliseconds", e)
e = copy.deepcopy(BASE); e["detail"] = {"type": "Policy:IAMUser/RootCredentialUsage", "severity": 2, "description": "Root credentials were used.", "region": "us-east-1"}
run("5 IAM finding with no instance details", e)
run("6 SNS_TOPIC_ARN not set", BASE, env=False)
