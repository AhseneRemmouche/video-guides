// Run the TypeScript handler locally against GuardDuty-shaped EventBridge events (same 6 cases as run_lambda.py).
// The SNS client is mocked with aws-sdk-client-mock, so nothing is sent to AWS.
import { readFileSync } from "node:fs";
import { mockClient } from "aws-sdk-client-mock";
import { SNSClient, PublishCommand } from "@aws-sdk/client-sns";
import { handler, type GuardDutyEvent } from "../src/index.js";

process.env.AWS_REGION ??= "us-east-1";
const TOPIC = "arn:aws:sns:us-east-1:123456789012:project_topic";

const snsMock = mockClient(SNSClient); // replaces send() on every SNSClient, including the one in index.ts
snsMock.on(PublishCommand).resolves({ MessageId: "m-1" });

const BASE: GuardDutyEvent = JSON.parse(readFileSync(new URL("./sample-event.json", import.meta.url), "utf8"));
const clone = (): GuardDutyEvent => structuredClone(BASE);

async function run(label: string, event: Partial<GuardDutyEvent>, env = true): Promise<void> {
  if (env) process.env.SNS_TOPIC_ARN = TOPIC;
  else delete process.env.SNS_TOPIC_ARN;
  snsMock.resetHistory();
  const result = await handler(event, undefined);
  console.log(`===== ${label}`);
  console.log(`return: {"statusCode": ${result.statusCode}, "body": ${JSON.stringify(result.body)}}`);
  const calls = snsMock.commandCalls(PublishCommand);
  if (calls.length) {
    const input = calls[0].args[0].input;
    if (input.TopicArn !== TOPIC) throw new Error(`wrong topic ${input.TopicArn}`);
    console.log("Subject:", input.Subject);
    console.log("Message:" + input.Message);
  }
}

await run("1 Trojan sample (severity 5)", BASE);
let e = clone();
Object.assign(e.detail, {
  type: "CryptoCurrency:EC2/BitcoinTool.B",
  severity: 8,
  description: "EC2 instance i-99999999 is querying a domain name that is associated with Bitcoin-related activity.",
});
await run("2 CryptoCurrency sample (severity 8)", e);
e = clone();
Object.assign(e.detail, { type: "Recon:EC2/Portscan", severity: 9.5 });
await run("3 Critical score 9.5 -> label?", e);
e = clone();
e.detail.service!.eventFirstSeen = "2026-12-15T05:33:57Z";
await run("4 time without milliseconds", e);
e = clone();
e.detail = { type: "Policy:IAMUser/RootCredentialUsage", severity: 2, description: "Root credentials were used.", region: "us-east-1" };
await run("5 IAM finding with no instance details", e);
await run("6 SNS_TOPIC_ARN not set", BASE, false);
