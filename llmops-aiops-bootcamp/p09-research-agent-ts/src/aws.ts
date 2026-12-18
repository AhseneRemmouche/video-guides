// One place that creates the AWS clients, so local/run-local.ts can swap them for local stand-ins
// (the Python version does the same by replacing boto3.client before the app is imported).
import { BedrockRuntimeClient } from "@aws-sdk/client-bedrock-runtime";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";

export const aws = {
  secrets: (region: string): SecretsManagerClient => new SecretsManagerClient({ region }),
  bedrock: (region: string): BedrockRuntimeClient => new BedrockRuntimeClient({ region }),
};
