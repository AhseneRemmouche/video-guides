// The course's model: OpenAI gpt-4.1-mini with temperature 0 (ChatOpenAI in agents.py).
import OpenAI from "openai";
import type { Chat } from "./agent.js";

export function makeChat(apiKey?: string): Chat {
  const client = new OpenAI({ apiKey: apiKey || process.env.OPENAI_API_KEY });
  return async (prompt) => {
    const response = await client.chat.completions.create({
      model: "gpt-4.1-mini",
      temperature: 0,
      messages: [{ role: "user", content: prompt }],
    });
    return response.choices[0]?.message?.content ?? "";
  };
}
