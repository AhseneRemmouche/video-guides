// One shared OpenAI client for every Week 7 script.
// Defaults to a local Ollama server (no paid key). Put OPENAI_BASE_URL,
// OPENAI_API_KEY and MODEL in a .env file to use another provider.
import "dotenv/config";
import OpenAI from "openai";

export const MODEL = process.env.MODEL ?? "llama3.2";
export const EMBED_MODEL = process.env.EMBED_MODEL ?? "nomic-embed-text";

export const client = new OpenAI({
  baseURL: process.env.OPENAI_BASE_URL ?? "http://localhost:11434/v1",
  apiKey: process.env.OPENAI_API_KEY ?? "ollama", // Ollama ignores the key
});

export type Msg = OpenAI.Chat.ChatCompletionMessageParam;
type Extra = Partial<OpenAI.Chat.ChatCompletionCreateParamsNonStreaming>;

export async function chat(messages: Msg[], extra: Extra = {}): Promise<string> {
  const response = await client.chat.completions.create({ model: MODEL, messages, temperature: 0, ...extra });
  return response.choices[0].message.content ?? "";
}

export async function ask(prompt: string, system?: string, extra: Extra = {}): Promise<string> {
  const messages: Msg[] = system ? [{ role: "system", content: system }] : [];
  messages.push({ role: "user", content: prompt });
  return chat(messages, extra);
}

export async function askJson<T = Record<string, unknown>>(prompt: string, system?: string): Promise<T> {
  const text = await ask(prompt, system, { response_format: { type: "json_object" } });
  return JSON.parse(text) as T;
}

export async function embed(texts: string[]): Promise<number[][]> {
  const response = await client.embeddings.create({ model: EMBED_MODEL, input: texts });
  return response.data.map((d) => d.embedding);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
