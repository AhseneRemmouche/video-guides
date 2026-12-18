// Claude (default) or Gemini in place of OpenAI. Same Chat shape, so the agent is unchanged.
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import type { Chat } from "./agent.js";

export type Provider = "claude" | "gemini";

export function makeChat(provider: Provider, apiKey?: string): Chat {
  if (provider === "gemini") {
    const ai = new GoogleGenAI({ apiKey: apiKey || process.env.GOOGLE_API_KEY });
    return async (prompt) => {
      const response = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: prompt });
      return response.text ?? "";
    };
  }
  const client = new Anthropic({ apiKey: apiKey || process.env.ANTHROPIC_API_KEY });
  return async (prompt) => {
    // No temperature for Claude; max_tokens leaves room for a short thinking step.
    const response = await client.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 4000,
      messages: [{ role: "user", content: prompt }],
    });
    const block = response.content.find((b) => b.type === "text");
    return block && block.type === "text" ? block.text : "";
  };
}
