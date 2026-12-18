// Claude + Gemini version of src/llm.ts (no OpenAI key). Same exports, so no
// other file changes. Groq stays on the OpenAI SDK: it has a free tier.
import Anthropic from "@anthropic-ai/sdk";
import { FunctionCallingConfigMode, GoogleGenAI } from "@google/genai";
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

const KEY_ENV: Record<string, string> = {
  anthropic: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
  groq: "GROQ_API_KEY",
};

function splitSystem(messages: ChatMessage[]) {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
  const rest = messages.filter((m) => m.role !== "system");
  return { system, rest };
}

function claude(apiKey: string): ChatClient {
  const client = new Anthropic({ apiKey });
  return async ({ model, messages, tools, forceTool }) => {
    const { system, rest } = splitSystem(messages);
    const r = await client.messages.create({
      model,
      max_tokens: 4000, // thinking uses tokens too; no temperature for Claude
      messages: rest.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      ...(system ? { system } : {}),
      ...(tools
        ? {
            tools: tools.map((t) => ({
              name: t.function.name,
              description: t.function.description,
              input_schema: t.function.parameters as Anthropic.Tool.InputSchema,
            })),
          }
        : {}),
      ...(forceTool ? { tool_choice: { type: "tool" as const, name: forceTool } } : {}),
    });
    if (r.stop_reason === "refusal") return { text: "[the model declined this request]", toolCalls: [] };
    const text = r.content.find((b) => b.type === "text")?.text ?? "";
    const toolCalls = r.content.flatMap((b) =>
      b.type === "tool_use" ? [{ name: b.name, args: b.input as Record<string, unknown> }] : [],
    );
    return { text, toolCalls };
  };
}

function gemini(apiKey: string): ChatClient {
  const client = new GoogleGenAI({ apiKey });
  return async ({ model, messages, tools, forceTool }) => {
    const { system, rest } = splitSystem(messages);
    const r = await client.models.generateContent({
      model,
      contents: rest.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] })),
      config: {
        ...(system ? { systemInstruction: system } : {}),
        ...(tools
          ? {
              tools: [
                {
                  functionDeclarations: tools.map((t) => ({
                    name: t.function.name,
                    description: t.function.description,
                    parametersJsonSchema: t.function.parameters,
                  })),
                },
              ],
            }
          : {}),
        ...(forceTool
          ? {
              toolConfig: {
                functionCallingConfig: { mode: FunctionCallingConfigMode.ANY, allowedFunctionNames: [forceTool] },
              },
            }
          : {}),
      },
    });
    const toolCalls = (r.functionCalls ?? []).map((c) => ({ name: c.name ?? "", args: c.args ?? {} }));
    return { text: toolCalls.length ? "" : (r.text ?? ""), toolCalls };
  };
}

function groq(apiKey: string): ChatClient {
  const client = new OpenAI({ apiKey, baseURL: "https://api.groq.com/openai/v1" });
  return async ({ model, messages, tools, forceTool }) => {
    const r = await client.chat.completions.create({
      model,
      messages,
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

export function getClient(provider: string): ChatClient {
  const env = KEY_ENV[provider];
  if (!env) throw new Error(`unknown provider '${provider}', expected one of ${Object.keys(KEY_ENV)}`);
  const key = process.env[env];
  if (!key) throw new Error(`${env} is not set - copy .env.example to .env and fill it in`);
  if (provider === "anthropic") return claude(key);
  if (provider === "gemini") return gemini(key);
  return groq(key);
}
