import boto3
import os
from datetime import datetime

sns = boto3.client("sns")


def get_remediation(finding_type):
    """
    Return remediation advice based on GuardDuty finding category.
    """

    if finding_type.startswith("Recon"):
        return (
            "Investigate reconnaissance activity. Review security groups, "
            "NACLs, and restrict unnecessary open ports."
        )

    elif finding_type.startswith("UnauthorizedAccess"):
        return (
            "Check IAM credentials and login activity. Rotate keys/passwords "
            "if compromise is suspected."
        )

    elif finding_type.startswith("Trojan") or finding_type.startswith("Backdoor"):
        return (
            "Isolate the EC2 instance immediately. Inspect running processes, "
            "network connections, and scan for malware."
        )

    elif finding_type.startswith("CryptoCurrency"):
        return (
            "Investigate high CPU usage and running processes. Stop the instance "
            "if unauthorized crypto mining is detected."
        )

    elif finding_type.startswith("Impact"):
        return (
            "Investigate possible data impact or abuse. Review logs and "
            "contain affected resources."
        )

    elif finding_type.startswith("Exfiltration"):
        return (
            "Possible data exfiltration detected. Review outbound traffic and "
            "restrict suspicious connections."
        )

    else:
        return (
            "Investigate this finding in the GuardDuty console. "
            "Review IAM activity, network traffic, and resource behavior."
        )


def get_severity_label(severity):
    if severity >= 7:
        return "HIGH"
    elif severity >= 4:
        return "MEDIUM"
    else:
        return "LOW"


def lambda_handler(event, context):
    try:
        detail = event.get("detail", {})

        finding_type = detail.get("type", "Unknown")
        description = detail.get("description", "No description available")
        region = detail.get("region", "Unknown")
        severity = detail.get("severity", 0)
        severity_label = get_severity_label(severity)

        time = detail.get("service", {}).get("eventFirstSeen", "")

        resource = detail.get("resource", {})
        instance_details = resource.get("instanceDetails", {})

        instance_id = instance_details.get("instanceId", "N/A")

        network_interfaces = instance_details.get("networkInterfaces", [])
        public_ip = (
            network_interfaces[0].get("publicIp", "N/A")
            if network_interfaces else "N/A"
        )

        profile = instance_details.get(
            "iamInstanceProfile", {}
        ).get("arn", "N/A")

        action = detail.get("service", {}).get("action", {})
        network_action = action.get("networkConnectionAction", {})

        remote_ip = network_action.get(
            "remoteIpDetails", {}
        ).get("ipAddressV4", "N/A")

        remote_port = network_action.get(
            "remotePortDetails", {}
        ).get("port", "N/A")

        formatted_time = "N/A"
        if time:
            try:
                formatted_time = datetime.strptime(
                    time, "%Y-%m-%dT%H:%M:%S.%fZ"
                ).strftime("%Y-%m-%d %H:%M:%S")
            except Exception:
                formatted_time = time

        recommendation = get_remediation(finding_type)

        readable_message = f"""
GuardDuty Security Alert

- Severity: {severity_label} (Score: {severity})
- Type: {finding_type}
- Description: {description}

- Instance ID: {instance_id}
- Instance Profile: {profile}
- Public IP: {public_ip}
- Remote IP: {remote_ip}:{remote_port}
- Region: {region}
- Time: {formatted_time} UTC

- Recommended Action:
{recommendation}

📘 GuardDuty Findings Guide:
https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings.html
"""

        sns.publish(
            TopicArn=os.environ["SNS_TOPIC_ARN"],
            Subject=f"{severity_label} GuardDuty Alert - {finding_type}",
            Message=readable_message,
        )

        return {
            "statusCode": 200,
            "body": f"Alert sent successfully for {finding_type}"
        }

    except Exception as e:
        print("Error:", str(e))
        return {
            "statusCode": 500,
            "body": f"Error processing event: {str(e)}"
        }
