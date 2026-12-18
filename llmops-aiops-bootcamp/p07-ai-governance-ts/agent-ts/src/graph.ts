// The governance flow as a LangGraph.js StateGraph: same nodes, same order as agent/graph.py.
import { Annotation, Command, END, START, StateGraph } from "@langchain/langgraph";
import { AGENTS, classify } from "./agents/orchestrator.js";
import * as gov from "./governance.js";
import { getClient, type ChatClient } from "./llm.js";
import { services } from "./services.js";

export type Layer = { layer: string; pass: boolean | null; reason: string };
type Args = Record<string, unknown>;

const State = Annotation.Root({
  message: Annotation<string>,
  role: Annotation<string>,
  spiffeId: Annotation<string>,
  humanUser: Annotation<string>,
  modelVersion: Annotation<string | null>,
  forceAgent: Annotation<string | null>,
  forceTool: Annotation<{ name: string; args: Args } | null>,
  layers: Annotation<Layer[]>,
  blockedAt: Annotation<string | null>,
  maskColumns: Annotation<string[]>,
  provider: Annotation<string>,
  modelId: Annotation<string>,
  agentName: Annotation<string>,
  instruction: Annotation<string>,
  routingNote: Annotation<string>,
  toolName: Annotation<string>,
  toolArgs: Annotation<Args>,
  toolResult: Annotation<unknown>,
  answer: Annotation<string | null>,
});
type S = typeof State.State;

/** How a node gets its model. Replaceable in tests. */
export const llm = { client: (provider: string): ChatClient => getClient(provider) };

const layer = (name: string, pass: boolean | null, reason = ""): Layer => ({ layer: name, pass, reason });

function block(s: S, at: string, reason: string, skipped: string[]) {
  const layers = [
    ...s.layers,
    layer(at, false, reason),
    ...skipped.map((n) => layer(n, null, `not reached - blocked at layer '${at}'`)),
  ];
  return new Command({ update: { layers, blockedAt: at }, goto: "logged" });
}

async function identity(s: S) {
  const note = `Keycloak user '${s.humanUser}' + SPIFFE ID ${s.spiffeId} both attached`;
  return new Command({ update: { layers: [...s.layers, layer("identity", true, note)] }, goto: "policy" });
}

async function policy(s: S) {
  const v = await gov.checkKillSwitch(s.spiffeId);
  if (!v.ok) return block(s, "policy", v.reason, ["data", "model", "agent_guardrails", "tool_call"]);
  const layers = [...s.layers, layer("policy", true, "identity is active, not revoked")];
  return new Command({ update: { layers }, goto: "data" });
}

async function data(s: S) {
  const maskColumns = await gov.getColumnsToMask();
  const note = `columns to mask this request: ${maskColumns.join(", ") || "none"}`;
  return new Command({ update: { maskColumns, layers: [...s.layers, layer("data", true, note)] }, goto: "model" });
}

async function model(s: S) {
  const g = await gov.checkModel(s.role, s.modelVersion);
  if (!g.ok) return block(s, "model", g.reason, ["agent_guardrails", "tool_call"]);
  return new Command({
    update: { layers: [...s.layers, layer("model", true, g.reason)], provider: g.provider, modelId: g.modelId },
    goto: "guardrails_input",
  });
}

async function guardrailsInput(s: S) {
  const v = gov.validateInput(s.message);
  if (!v.ok) return block(s, "agent_guardrails", v.reason, ["tool_call"]);
  const layers = [...s.layers, layer("agent_guardrails", true, "input check passed")];
  return new Command({ update: { layers }, goto: "routing" });
}

async function routing(s: S) {
  let agentName = s.forceAgent ?? "";
  let instruction = s.message;
  let routingNote = `routing to '${agentName}' forced by request`;
  if (!s.forceAgent) {
    [agentName, instruction] = await classify(llm.client(s.provider), s.modelId, s.message);
    routingNote = `orchestrator routed to '${agentName}'`;
  }
  const v = await gov.checkToolAccess(s.role, `route:${agentName}`, s.spiffeId);
  if (!v.ok) return block(s, "tool_call", `${routingNote}, but denied: ${v.reason}`, []);
  return new Command({ update: { agentName, instruction, routingNote }, goto: "tool_select" });
}

async function toolSelect(s: S) {
  if (s.forceTool) {
    return new Command({ update: { toolName: s.forceTool.name, toolArgs: s.forceTool.args }, goto: "tool_authz" });
  }
  const reply = await llm.client(s.provider)({
    model: s.modelId,
    messages: [{ role: "user", content: s.instruction }],
    tools: AGENTS[s.agentName]!.TOOL_SCHEMAS,
  });
  const call = reply.toolCalls[0];
  if (call) return new Command({ update: { toolName: call.name, toolArgs: call.args }, goto: "tool_authz" });
  const layers = [...s.layers, layer("tool_call", true, `${s.routingNote}; no tool call needed`)];
  return new Command({ update: { layers, answer: reply.text }, goto: "guardrails_output" });
}

async function toolAuthz(s: S) {
  const v = await gov.checkToolAccess(s.role, s.toolName, s.spiffeId);
  if (!v.ok) return block(s, "tool_call", `${s.routingNote}; tool denied: ${v.reason}`, []);
  return new Command({ goto: "runtime_execute" });
}

async function runtimeExecute(s: S) {
  const r = await gov.callToolGoverned(s.role, s.toolName, s.toolArgs);
  if (!r.ok) return block(s, "tool_call", `${s.routingNote}; blocked at runtime: ${r.reason}`, []);
  const note = `${s.routingNote}; tool '${s.toolName}' authorized (OPA) and screened (runtime); result masked per data layer`;
  return new Command({
    update: { toolResult: gov.maskResult(r.result, s.maskColumns), layers: [...s.layers, layer("tool_call", true, note)] },
    goto: "final_answer",
  });
}

async function finalAnswer(s: S) {
  const reply = await llm.client(s.provider)({
    model: s.modelId,
    messages: [
      { role: "user", content: s.instruction },
      { role: "assistant", content: `Calling ${s.toolName}(${JSON.stringify(s.toolArgs)})` },
      { role: "user", content: `Tool result: ${JSON.stringify(s.toolResult)}. Answer the original question using this.` },
    ],
  });
  return new Command({ update: { answer: reply.text }, goto: "guardrails_output" });
}

async function guardrailsOutput(s: S) {
  const v = gov.validateOutput(s.answer ?? "");
  const layers = s.layers.map((l) =>
    l.layer === "agent_guardrails"
      ? { ...l, pass: l.pass && v.ok, reason: `${l.reason}; ${v.ok ? "output check passed" : v.reason}` }
      : l,
  );
  const answer = v.ok ? s.answer : `[response withheld: ${v.reason}]`;
  return new Command({ update: { layers, answer }, goto: "logged" });
}

async function logged(s: S) {
  const metadata = { role: s.role, keycloak_user: s.humanUser, blocked_at: s.blockedAt, layer_results: s.layers };
  let id: string | null = null;
  try {
    id = await services.trace(s.message, s.answer, metadata);
  } catch (e) {
    console.log(`[agent] Langfuse did not accept the trace: ${String(e)}`);
  }
  const note = id ? `trace ${id} recorded in Langfuse` : "no trace recorded (Langfuse keys missing or server down)";
  return { layers: [...s.layers, layer("logged", id !== null, note)] };
}

export const CHAT_GRAPH = new StateGraph(State)
  .addNode("identity", identity, { ends: ["policy"] })
  .addNode("policy", policy, { ends: ["data", "logged"] })
  .addNode("data", data, { ends: ["model"] })
  .addNode("model", model, { ends: ["guardrails_input", "logged"] })
  .addNode("guardrails_input", guardrailsInput, { ends: ["routing", "logged"] })
  .addNode("routing", routing, { ends: ["tool_select", "logged"] })
  .addNode("tool_select", toolSelect, { ends: ["tool_authz", "guardrails_output"] })
  .addNode("tool_authz", toolAuthz, { ends: ["runtime_execute", "logged"] })
  .addNode("runtime_execute", runtimeExecute, { ends: ["final_answer", "logged"] })
  .addNode("final_answer", finalAnswer, { ends: ["guardrails_output"] })
  .addNode("guardrails_output", guardrailsOutput, { ends: ["logged"] })
  .addNode("logged", logged)
  .addEdge(START, "identity")
  .addEdge("logged", END)
  .compile();
