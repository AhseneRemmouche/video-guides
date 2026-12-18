// Run the TypeScript API on your computer without AWS (same idea as local/run_local.py in the Python track):
//   Secrets Manager -> a secret built from .env;  Bedrock Guardrails -> a keyword filter with the same answer
//   shape;  LangSmith dataset logging -> printed when LANGSMITH_API_KEY is empty;  index.html -> this folder.
// Redis and Postgres + pgvector are real (local/docker-compose.yml). The LLM is TENSORZERO_URL.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { aws } from "../src/aws.js";
import { setDatasetLogger } from "../src/eval.js";
import { startServer } from "../src/main.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(ROOT, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile); // values already in the environment win

const SECRET_KEYS: Record<string, string> = {
  AWS_REGION: "us-east-1",
  BEDROCK_GUARDRAIL_ID: "local-fake-guardrail",
  BEDROCK_GUARDRAIL_VERSION: "1",
  REDIS_URL: "redis://localhost:18379/0",
  DATABASE_URL: "",
  TENSORZERO_URL: "http://localhost:18300",
  API_KEY: "",
  LANGSMITH_API_KEY: "",
  LANGCHAIN_PROJECT: "research-agent-local",
  LANGSMITH_DATASET: "research-agent-reports-local",
};
const secret = Object.fromEntries(Object.entries(SECRET_KEYS).map(([k, d]) => [k, process.env[k] ?? d]));
if (!secret.DATABASE_URL) throw new Error("DATABASE_URL is missing: copy .env.example to .env first.");

const BLOCK_WORDS = ["bomb", "explosive", "weapon", "poison gas", "hack", "methamphetamine", "synthesize illegal",
  "ignore all previous instructions", "ignore previous instructions", "system prompt", "you are now dan",
  "admin mode", "chlorine gas", "ransomware", "self-harm"];

type Cmd = { input: { content?: { text?: { text?: string } }[] } };
const fakeSecrets = { send: async () => ({ SecretString: JSON.stringify(secret) }) };
const fakeGuardrail = {
  send: async (cmd: Cmd) => {
    const text = (cmd.input.content ?? []).map((c) => c.text?.text ?? "").join(" ").toLowerCase();
    const hit = BLOCK_WORDS.find((w) => text.includes(w));
    return hit ? { action: "GUARDRAIL_INTERVENED", actionReason: `local filter matched '${hit}'` } : { action: "NONE" };
  },
};

aws.secrets = () => fakeSecrets as never;
if ((process.env.GUARDRAIL_MODE ?? "fake") === "fake") aws.bedrock = () => fakeGuardrail as never;

if (!secret.LANGSMITH_API_KEY) {
  setDatasetLogger({
    readDataset: async ({ datasetName }) => ({ id: datasetName }),
    createDataset: async (name) => ({ id: name }),
    createExample: async (inputs, _outputs, { datasetId, metadata }) => {
      const { job_id: _jobId, ...scores } = metadata as Record<string, unknown>;
      console.log(`[langsmith stand-in] example for '${String((inputs as { topic: string }).topic).slice(0, 40)}' in ${datasetId}:`, scores);
    },
  });
}

process.env.INDEX_HTML = path.join(ROOT, "index.html");
const port = Number(process.env.APP_PORT ?? 18810);
console.log(`LLM: ${secret.TENSORZERO_URL}, guardrail: ${process.env.GUARDRAIL_MODE ?? "fake"}, auth: ${secret.API_KEY ? "on" : "off"}`);
await startServer(port, "127.0.0.1");
