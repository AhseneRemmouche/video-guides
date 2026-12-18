// Port of app/guardrails.py: ask the Bedrock Guardrail about the user's topic (INPUT) and the report (OUTPUT).
import { ApplyGuardrailCommand, type ApplyGuardrailCommandOutput } from "@aws-sdk/client-bedrock-runtime";
import { aws } from "./aws.js";
import type { Config } from "./config.js";
import { withRetry } from "./retry.js";

function applyGuardrail(config: Config, text: string, source: "INPUT" | "OUTPUT"): Promise<ApplyGuardrailCommandOutput> {
  const client = aws.bedrock(config.awsRegion);
  return client.send(new ApplyGuardrailCommand({
    guardrailIdentifier: config.bedrockGuardrailId,
    guardrailVersion: config.bedrockGuardrailVersion,
    source,
    content: [{ text: { text } }],
  }));
}

export async function validateInput(config: Config, text: string): Promise<[boolean, string]> {
  const response = await withRetry(() => applyGuardrail(config, text, "INPUT"), config.llmMaxRetries, config.llmRetryDelay);
  if (response.action === "GUARDRAIL_INTERVENED") return [false, "Input blocked by safety guardrail."];
  return [true, ""];
}

export async function validateOutput(config: Config, text: string): Promise<[boolean, string]> {
  const response = await withRetry(() => applyGuardrail(config, text, "OUTPUT"), config.llmMaxRetries, config.llmRetryDelay);
  if (response.action === "GUARDRAIL_INTERVENED") return [false, "Output blocked by safety guardrail."];
  return [true, ""];
}
