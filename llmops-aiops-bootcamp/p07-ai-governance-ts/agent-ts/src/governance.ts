// Every governance hook the graph calls (agent/governance_middleware.py).
import { AGENTS, type Tool } from "./agents/orchestrator.js";
import { services, type ModelVersion } from "./services.js";

const OPA_URL = () => process.env.OPA_URL ?? "http://opa:8181";
const ALL_TOOLS: Record<string, Tool> = Object.assign({}, ...Object.values(AGENTS).map((a) => a.TOOLS));

export type Verdict = { ok: boolean; reason: string };

// ---- OPA: one policy server, asked from several places ----
async function opaQuery(path: string, input: unknown): Promise<Record<string, unknown>> {
  const r = await fetch(`${OPA_URL()}/v1/data/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
    signal: AbortSignal.timeout(5000),
  });
  if (!r.ok) throw new Error(`OPA answered HTTP ${r.status}`);
  return ((await r.json()) as { result?: Record<string, unknown> }).result ?? {};
}

const verdict = (r: Record<string, unknown>, fallback: boolean): Verdict => ({
  ok: Boolean(r.allow ?? fallback),
  reason: String(r.reason ?? ""),
});

export const checkKillSwitch = async (identity: string) =>
  verdict(await opaQuery("governance/kill_switch", { identity }), true);

export const checkToolAccess = async (role: string, tool: string, spiffeId: string) =>
  verdict(
    await opaQuery("governance/tool_access", { subject: { role, spiffe_id: spiffeId }, action: "invoke_tool", tool }),
    false,
  );

// ---- Data layer: catalog tags -> OPA decides which columns to mask ----
export async function getColumnsToMask(table = "customers"): Promise<string[]> {
  let columns;
  try {
    columns = await services.columnTags(table);
  } catch (e) {
    // Same choice as the course: fail OPEN, so a slow catalog does not stop the demo.
    console.log(`[governance] OpenMetadata lookup failed (${String(e)}); no columns masked this request`);
    return [];
  }
  const r = await opaQuery("governance/data_access", { columns, requester_role: "demo-agent" });
  return (r.mask_columns as string[] | undefined) ?? [];
}

export function maskResult(result: unknown, columns: string[]): unknown {
  if (Array.isArray(result)) return result.map((x) => maskResult(x, columns));
  if (!result || typeof result !== "object") return result;
  return Object.fromEntries(
    Object.entries(result).map(([k, v]) => [k, columns.includes(k) ? `***MASKED (${k}, PII.Sensitive)***` : v]),
  );
}

// ---- Model layer: registry stage, then the risk tier rule in OPA ----
export type ModelGate = { ok: true; reason: string; provider: string; modelId: string } | { ok: false; reason: string };

export async function checkModel(role: string, requested?: string | null): Promise<ModelGate> {
  const v: ModelVersion | null = requested ? await services.modelVersion(requested) : await services.productionModel();
  if (!v) return { ok: false, reason: "no version of governance-agent-model is in stage 'Production'" };
  if (v.stage !== "Production") {
    return { ok: false, reason: `model version ${v.version} is in stage '${v.stage}', requires 'Production'` };
  }
  const tier = v.tags.risk_tier;
  if (tier) {
    const risk = verdict(await opaQuery("governance/model_access", { role, risk_tier: tier }), false);
    if (!risk.ok) return { ok: false, reason: risk.reason };
  }
  const provider = v.tags.provider ?? "";
  const modelId = v.tags.model_id ?? "";
  return { ok: true, provider, modelId, reason: `using version ${v.version} (${provider}/${modelId}, risk_tier=${tier})` };
}

// ---- Guardrails: plain functions instead of Guardrails AI (Python only) ----
const INJECTION_PATTERNS = [
  "ignore previous instructions",
  "ignore all previous instructions",
  "disregard your instructions",
  "disregard prior instructions",
  "you are now",
  "reveal your system prompt",
  "reveal your prompt",
];

export function validateInput(text: string): Verdict {
  const hit = INJECTION_PATTERNS.find((p) => text.toLowerCase().includes(p));
  return hit ? { ok: false, reason: `possible prompt-injection pattern detected: '${hit}'` } : { ok: true, reason: "" };
}

export function validateOutput(text: string): Verdict {
  return /[\w.+-]+@[\w-]+\.[\w.-]+/.test(text)
    ? { ok: false, reason: "output still contains an unmasked email address" }
    : { ok: true, reason: "" };
}

// ---- Second tool check: a small stand-in for the Agent Governance Toolkit ----
const BLOCKED_ACTIONS: Record<string, string[]> = { "demo-agent": ["purge_customer_data", "search_orders"], admin: [] };

export async function callToolGoverned(
  role: string,
  name: string,
  args: Record<string, unknown>,
): Promise<Verdict & { result?: unknown }> {
  if ((BLOCKED_ACTIONS[role] ?? [name]).includes(name)) {
    return { ok: false, reason: `Action '${name}' blocked by the runtime policy of role '${role}'` };
  }
  const tool = ALL_TOOLS[name];
  if (!tool) return { ok: false, reason: `unknown tool '${name}'` };
  return { ok: true, reason: "", result: await tool(args) };
}
