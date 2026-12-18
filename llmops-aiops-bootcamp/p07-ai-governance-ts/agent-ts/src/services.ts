// Small REST clients for the two catalogs (MLflow registry, OpenMetadata) and
// the SPIRE identity. Kept in one mutable object so the offline test can
// replace single functions without any mocking library.
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";

const MLFLOW = () => process.env.MLFLOW_TRACKING_URI ?? "http://mlflow:5000";
const OM = () => process.env.OPENMETADATA_URL ?? "http://openmetadata-server:8585/api";
const MODEL_NAME = "governance-agent-model";

export type ModelVersion = { version: string; stage: string; tags: Record<string, string> };
export type ColumnTags = { name: string; tags: string[] };

type RawVersion = { version: string; current_stage: string; tags?: { key: string; value: string }[] };
const toVersion = (v: RawVersion): ModelVersion => ({
  version: v.version,
  stage: v.current_stage,
  tags: Object.fromEntries((v.tags ?? []).map((t) => [t.key, t.value])),
});

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
  return (await r.json()) as T;
}

async function omToken(): Promise<string> {
  const password = Buffer.from(process.env.OPENMETADATA_ADMIN_PASSWORD ?? "").toString("base64");
  const body = JSON.stringify({ email: process.env.OPENMETADATA_ADMIN_EMAIL ?? "admin@open-metadata.org", password });
  const r = await getJson<{ accessToken: string }>(`${OM()}/v1/users/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  return r.accessToken;
}

export const services = {
  /** The newest version in stage Production, or null. */
  async productionModel(): Promise<ModelVersion | null> {
    const r = await getJson<{ model_versions?: RawVersion[] }>(
      `${MLFLOW()}/api/2.0/mlflow/registered-models/get-latest-versions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: MODEL_NAME, stages: ["Production"] }),
      },
    );
    const v = r.model_versions?.[0];
    return v ? toVersion(v) : null;
  },

  async modelVersion(version: string): Promise<ModelVersion> {
    const q = new URLSearchParams({ name: MODEL_NAME, version });
    const r = await getJson<{ model_version: RawVersion }>(`${MLFLOW()}/api/2.0/mlflow/model-versions/get?${q}`);
    return toVersion(r.model_version);
  },

  /** Column names + tags of one table, read from the OpenMetadata catalog. */
  async columnTags(table: string): Promise<ColumnTags[]> {
    const fqn = `governance-demo-source.governance_demo.public.${table}`;
    const t = await getJson<{ columns: { name: string; tags?: { tagFQN: string }[] }[] }>(
      `${OM()}/v1/tables/name/${encodeURIComponent(fqn)}?fields=tags,columns`,
      { headers: { Authorization: `Bearer ${await omToken()}` } },
    );
    return t.columns.map((c) => ({ name: c.name, tags: (c.tags ?? []).map((x) => x.tagFQN) }));
  },

  /** Sends one trace to Langfuse's ingestion API. Returns its id, or null when no keys are set. */
  async trace(input: string, output: string | null, metadata: unknown): Promise<string | null> {
    const { LANGFUSE_PUBLIC_KEY: pub, LANGFUSE_SECRET_KEY: secret } = process.env;
    if (!pub || !secret) return null;
    const id = randomUUID();
    const event = { id: randomUUID(), timestamp: new Date().toISOString(), type: "trace-create" };
    const body = { id, name: "agent_chat", input, output, metadata };
    await getJson(`${process.env.LANGFUSE_HOST ?? "http://langfuse:3000"}/api/public/ingestion`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`${pub}:${secret}`).toString("base64")}`,
      },
      body: JSON.stringify({ batch: [{ ...event, body }] }),
    });
    return id;
  },

  /** Asks the SPIRE agent who we are. No fallback to a fixed ID, on purpose. */
  async spiffeId(retries = 30): Promise<string> {
    const socket = (process.env.SPIFFE_ENDPOINT_SOCKET ?? "unix:///run/spire/sockets/agent.sock").replace("unix://", "");
    const bin = process.env.SPIRE_AGENT_BIN ?? "/opt/spire/bin/spire-agent";
    for (let i = 1; ; i++) {
      try {
        const { stdout } = await promisify(execFile)(bin, ["api", "fetch", "x509", "-socketPath", socket]);
        const id = stdout.match(/spiffe:\/\/\S+/)?.[0];
        if (id) return id;
        throw new Error("no SPIFFE ID in the answer");
      } catch (e) {
        if (i >= retries) throw new Error(`could not fetch an SVID after ${retries} attempts`, { cause: e });
        console.log(`[governance] SVID fetch attempt ${i}/${retries} failed`);
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  },
};
