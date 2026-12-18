// Supervisor: one LLM call that must use the `handoff` tool to pick ONE specialist.
import type { ChatClient, ChatTool } from "../llm.js";
import * as adminAgent from "./adminAgent.js";
import * as billingAgent from "./billingAgent.js";
import * as orderAgent from "./orderAgent.js";

export type Tool = (args: Record<string, unknown>) => Promise<unknown>;
type Specialist = { NAME: string; DESCRIPTION: string; TOOLS: Record<string, Tool>; TOOL_SCHEMAS: ChatTool[] };

export const AGENTS: Record<string, Specialist> = {
  [orderAgent.NAME]: orderAgent,
  [billingAgent.NAME]: billingAgent,
  [adminAgent.NAME]: adminAgent,
};

const HANDOFF_SCHEMA: ChatTool[] = [
  {
    type: "function",
    function: {
      name: "handoff",
      description: "Route the user's request to the specialist agent best suited to handle it.",
      parameters: {
        type: "object",
        properties: {
          agent: { type: "string", enum: Object.keys(AGENTS) },
          instruction: { type: "string", description: "What the specialist agent should do." },
        },
        required: ["agent", "instruction"],
      },
    },
  },
];

const SYSTEM_PROMPT =
  "You are a routing orchestrator for a customer support system with three specialist agents: " +
  Object.values(AGENTS).map((a) => `${a.NAME} (${a.DESCRIPTION})`).join(", ") +
  ". Always call the `handoff` function to route the user's message to exactly one specialist.";

export async function classify(client: ChatClient, modelId: string, message: string): Promise<[string, string]> {
  const reply = await client({
    model: modelId,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: message },
    ],
    tools: HANDOFF_SCHEMA,
    forceTool: "handoff",
  });
  const call = reply.toolCalls[0];
  if (!call) throw new Error("orchestrator did not return a handoff call");
  const agent = String(call.args.agent);
  if (!(agent in AGENTS)) throw new Error(`orchestrator routed to unknown agent '${agent}'`);
  return [agent, String(call.args.instruction ?? message)];
}
