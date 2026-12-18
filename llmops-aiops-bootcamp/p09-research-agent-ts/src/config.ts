// Port of app/config.py: every setting comes from ONE Secrets Manager secret, loaded once and cached.
import os from "node:os";
import { GetSecretValueCommand, SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { aws } from "./aws.js";

let cachedSecret: Record<string, string> | null = null; // like @lru_cache(maxsize=1)

async function loadSecret(): Promise<Record<string, string>> {
  if (cachedSecret) return cachedSecret;
  const region = process.env.AWS_REGION ?? "us-east-1";
  const client: SecretsManagerClient = aws.secrets(region);
  const response = await client.send(new GetSecretValueCommand({ SecretId: "research-agent/config" }));
  cachedSecret = JSON.parse(response.SecretString ?? "{}");
  return cachedSecret!;
}

export interface Config {
  awsRegion: string;
  bedrockGuardrailId: string;
  bedrockGuardrailVersion: string;
  redisUrl: string;
  databaseUrl: string;
  tensorzeroUrl: string;
  apiKey: string;
  langsmithApiKey: string;
  langchainProject: string;
  langsmithDataset: string;
  cacheTtl: number;
  cacheSimilarityThreshold: number;
  sessionTtl: number;
  sessionMaxMessages: number;
  sessionContentTruncate: number;
  ltmDays: number;
  ltmThreshold: number;
  ltmDiffThreshold: number;
  ltmDiffLimit: number;
  ivfflatLists: number;
  streamKey: string;
  consumerGroup: string;
  consumerName: string;
  resultTtl: number;
  agentReportTruncate: number;
  agentMaxIterations: number;
  evalReportTruncate: number;
  evalCommentTruncate: number;
  llmMaxRetries: number;
  llmRetryDelay: number;
  rateLimitRequests: number;
  rateLimitWindow: number;
  dbPoolMin: number;
  dbPoolMax: number;
}

export async function loadConfig(): Promise<Config> {
  const data = await loadSecret();
  const required = (key: string): string => {
    if (!(key in data)) throw new Error(`Secret research-agent/config has no ${key}`); // Python: KeyError
    return data[key];
  };
  const num = (key: string, fallback: number): number => Number(data[key] ?? fallback);

  const config: Config = {
    awsRegion: data.AWS_REGION ?? "us-east-1",
    bedrockGuardrailId: required("BEDROCK_GUARDRAIL_ID"),
    bedrockGuardrailVersion: required("BEDROCK_GUARDRAIL_VERSION"),
    redisUrl: required("REDIS_URL"),
    databaseUrl: required("DATABASE_URL"),
    tensorzeroUrl: required("TENSORZERO_URL"),
    apiKey: data.API_KEY ?? "",
    langsmithApiKey: data.LANGSMITH_API_KEY ?? "",
    langchainProject: data.LANGCHAIN_PROJECT ?? "research-agent",
    langsmithDataset: data.LANGSMITH_DATASET ?? "research-agent-reports",
    cacheTtl: num("CACHE_TTL", 3600),
    cacheSimilarityThreshold: num("CACHE_SIMILARITY_THRESHOLD", 0.85),
    sessionTtl: num("SESSION_TTL", 1800),
    sessionMaxMessages: num("SESSION_MAX_MESSAGES", 5),
    sessionContentTruncate: num("SESSION_CONTENT_TRUNCATE", 500),
    ltmDays: num("LTM_DAYS", 7),
    ltmThreshold: num("LTM_THRESHOLD", 0.88),
    ltmDiffThreshold: num("LTM_DIFF_THRESHOLD", 0.7),
    ltmDiffLimit: num("LTM_DIFF_LIMIT", 5),
    ivfflatLists: num("IVFFLAT_LISTS", 100),
    streamKey: data.STREAM_KEY ?? "research:jobs",
    consumerGroup: data.CONSUMER_GROUP ?? "workers",
    consumerName: data.CONSUMER_NAME ?? os.hostname(), // unique per ECS task
    resultTtl: num("RESULT_TTL", 3600),
    agentReportTruncate: num("AGENT_REPORT_TRUNCATE", 3000),
    agentMaxIterations: num("AGENT_MAX_ITERATIONS", 2),
    evalReportTruncate: num("EVAL_REPORT_TRUNCATE", 1500),
    evalCommentTruncate: num("EVAL_COMMENT_TRUNCATE", 300),
    llmMaxRetries: num("LLM_MAX_RETRIES", 3),
    llmRetryDelay: num("LLM_RETRY_DELAY", 1.0),
    rateLimitRequests: num("RATE_LIMIT_REQUESTS", 10),
    rateLimitWindow: num("RATE_LIMIT_WINDOW", 60),
    dbPoolMin: num("DB_POOL_MIN", 2),
    dbPoolMax: num("DB_POOL_MAX", 10),
  };

  if (config.langsmithApiKey) {
    // The JS SDK reads the LANGSMITH_* names (it also accepts the older LANGCHAIN_* ones).
    process.env.LANGSMITH_TRACING = "true";
    process.env.LANGSMITH_API_KEY = config.langsmithApiKey;
    process.env.LANGSMITH_PROJECT = config.langchainProject;
    process.env.LANGSMITH_ENDPOINT = "https://api.smith.langchain.com";
  }
  return config;
}
