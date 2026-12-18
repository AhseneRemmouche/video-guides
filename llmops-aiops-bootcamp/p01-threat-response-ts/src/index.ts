// The course's Lambda (lambda_function.py) ported to TypeScript for the nodejs22.x runtime.
// Same logic and the same alert text; publishes with the AWS SDK for JavaScript v3.
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import type { EventBridgeEvent } from "aws-lambda";

const sns = new SNSClient({});

// The parts of a GuardDuty finding this function reads (EventBridge puts the finding in event.detail).
export interface GuardDutyFinding {
  type?: string;
  description?: string;
  region?: string;
  severity?: number;
  service?: {
    eventFirstSeen?: string;
    action?: {
      networkConnectionAction?: {
        remoteIpDetails?: { ipAddressV4?: string };
        remotePortDetails?: { port?: number };
      };
    };
  };
  resource?: {
    instanceDetails?: {
      instanceId?: string;
      networkInterfaces?: { publicIp?: string }[];
      iamInstanceProfile?: { arn?: string };
    };
  };
}

export type GuardDutyEvent = EventBridgeEvent<"GuardDuty Finding", GuardDutyFinding>;

export interface HandlerResult {
  statusCode: number;
  body: string;
}

/** Return remediation advice based on GuardDuty finding category. */
export function getRemediation(findingType: string): string {
  if (findingType.startsWith("Recon")) {
    return (
      "Investigate reconnaissance activity. Review security groups, " +
      "NACLs, and restrict unnecessary open ports."
    );
  } else if (findingType.startsWith("UnauthorizedAccess")) {
    return (
      "Check IAM credentials and login activity. Rotate keys/passwords " +
      "if compromise is suspected."
    );
  } else if (findingType.startsWith("Trojan") || findingType.startsWith("Backdoor")) {
    return (
      "Isolate the EC2 instance immediately. Inspect running processes, " +
      "network connections, and scan for malware."
    );
  } else if (findingType.startsWith("CryptoCurrency")) {
    return (
      "Investigate high CPU usage and running processes. Stop the instance " +
      "if unauthorized crypto mining is detected."
    );
  } else if (findingType.startsWith("Impact")) {
    return (
      "Investigate possible data impact or abuse. Review logs and " +
      "contain affected resources."
    );
  } else if (findingType.startsWith("Exfiltration")) {
    return (
      "Possible data exfiltration detected. Review outbound traffic and " +
      "restrict suspicious connections."
    );
  } else {
    return (
      "Investigate this finding in the GuardDuty console. " +
      "Review IAM activity, network traffic, and resource behavior."
    );
  }
}

export function getSeverityLabel(severity: number): string {
  if (severity >= 7) {
    return "HIGH";
  } else if (severity >= 4) {
    return "MEDIUM";
  } else {
    return "LOW";
  }
}

// Python's strptime("%Y-%m-%dT%H:%M:%S.%fZ") + strftime("%Y-%m-%d %H:%M:%S"): anything else is shown as is.
export function formatTime(time: string): string {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})\.\d{1,6}Z$/.exec(time);
  return m ? `${m[1]} ${m[2]}` : time;
}

export async function handler(event: Partial<GuardDutyEvent>, _context?: unknown): Promise<HandlerResult> {
  try {
    const detail: GuardDutyFinding = event.detail ?? {};

    const findingType = detail.type ?? "Unknown";
    const description = detail.description ?? "No description available";
    const region = detail.region ?? "Unknown";
    const severity = detail.severity ?? 0;
    const severityLabel = getSeverityLabel(severity);

    const time = detail.service?.eventFirstSeen ?? "";

    const instanceDetails = detail.resource?.instanceDetails ?? {};

    const instanceId = instanceDetails.instanceId ?? "N/A";

    const networkInterfaces = instanceDetails.networkInterfaces ?? [];
    const publicIp = networkInterfaces.length > 0 ? (networkInterfaces[0].publicIp ?? "N/A") : "N/A";

    const profile = instanceDetails.iamInstanceProfile?.arn ?? "N/A";

    const networkAction = detail.service?.action?.networkConnectionAction ?? {};

    const remoteIp = networkAction.remoteIpDetails?.ipAddressV4 ?? "N/A";

    const remotePort = networkAction.remotePortDetails?.port ?? "N/A";

    const formattedTime = time ? formatTime(time) : "N/A";

    const recommendation = getRemediation(findingType);

    const readableMessage = `
GuardDuty Security Alert

- Severity: ${severityLabel} (Score: ${severity})
- Type: ${findingType}
- Description: ${description}

- Instance ID: ${instanceId}
- Instance Profile: ${profile}
- Public IP: ${publicIp}
- Remote IP: ${remoteIp}:${remotePort}
- Region: ${region}
- Time: ${formattedTime} UTC

- Recommended Action:
${recommendation}

📘 GuardDuty Findings Guide:
https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings.html
`;

    const topicArn = process.env.SNS_TOPIC_ARN;
    if (!topicArn) {
      throw new Error("'SNS_TOPIC_ARN'"); // same text as Python's KeyError, so both logs read alike
    }

    await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: `${severityLabel} GuardDuty Alert - ${findingType}`,
        Message: readableMessage,
      }),
    );

    return {
      statusCode: 200,
      body: `Alert sent successfully for ${findingType}`,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.log("Error:", message);
    return {
      statusCode: 500,
      body: `Error processing event: ${message}`,
    };
  }
}
