// One chat function per provider. OpenAI and Groq share the OpenAI SDK
// (Groq speaks the same API at another address), as in agent/llm_client.py.
import OpenAI from "openai";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
export type ChatTool = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};
export type ToolCall = { name: string; args: Record<string, unknown> };
export type ChatReply = { text: string; toolCalls: ToolCall[] };
export type ChatRequest = { model: string; messages: ChatMessage[]; tools?: ChatTool[]; forceTool?: string };
export type ChatClient = (req: ChatRequest) => Promise<ChatReply>;

const ENDPOINTS: Record<string, { baseURL?: string; keyEnv: string }> = {
  openai: { keyEnv: "OPENAI_API_KEY" },
  groq: { baseURL: "https://api.groq.com/openai/v1", keyEnv: "GROQ_API_KEY" },
};

export function getClient(provider: string): ChatClient {
  const cfg = ENDPOINTS[provider];
  if (!cfg) throw new Error(`unknown provider '${provider}', expected one of ${Object.keys(ENDPOINTS)}`);
  const apiKey = process.env[cfg.keyEnv];
  if (!apiKey) throw new Error(`${cfg.keyEnv} is not set - copy .env.example to .env and fill it in`);
  const client = new OpenAI({ apiKey, baseURL: cfg.baseURL });

  return async ({ model, messages, tools, forceTool }) => {
    const r = await client.chat.completions.create({
      model,
      messages,
      // GPT-6 models: function calling in Chat Completions needs reasoning_effort "none"
      ...(provider === "openai" ? { reasoning_effort: "none" as const } : {}),
      ...(tools ? { tools } : {}),
      ...(forceTool ? { tool_choice: { type: "function" as const, function: { name: forceTool } } } : {}),
    });
    const m = r.choices[0]!.message;
    const toolCalls = (m.tool_calls ?? []).flatMap((c) =>
      c.type === "function" ? [{ name: c.function.name, args: JSON.parse(c.function.arguments || "{}") }] : [],
    );
    return { text: m.content ?? "", toolCalls };
  };
}
