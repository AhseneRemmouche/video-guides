// Day 3 - A chat function with history + a system prompt, on Claude (no OpenAI key)
// Same chat(message, history) core as day3_chatbot.ts, so the React UI (and the Hono
// server in server/index_claude.ts) can reuse it. Needs ANTHROPIC_API_KEY.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-haiku-5-5";

export const DEFAULT_SYSTEM_MESSAGE =
  "You are a helpful assistant in a clothes store. You should try to gently encourage the " +
  "customer to try items that are on sale. Hats are 60% off, and most other items are 50% off. " +
  "For example, if the customer says 'I'm looking to buy a hat', you could reply something like, " +
  "'Wonderful - we have lots of hats - including several that are part of our sales event.' " +
  "Encourage the customer to buy hats if they are unsure what to get.\n" +
  "If the customer asks for shoes, you should respond that shoes are not on sale today, but " +
  "remind the customer to look at hats!";

export type ChatMessage = { role: "user" | "assistant"; content: string };

// Build what the Messages API expects: the system prompt on its own + prior turns + the new message.
// Like the Python lab, we tweak the system prompt on the fly when 'belt' is mentioned.
export function buildMessages(
  message: string,
  history: ChatMessage[],
  system: string = DEFAULT_SYSTEM_MESSAGE,
): { system: string; messages: Anthropic.MessageParam[] } {
  let relevantSystem = system;
  if (message.toLowerCase().includes("belt")) {
    relevantSystem +=
      " The store does not sell belts; if you are asked for belts, be sure to point out other items on sale.";
  }
  const messages: Anthropic.MessageParam[] = [
    ...history.map((h) => ({ role: h.role, content: h.content })),
    { role: "user", content: message },
  ];
  return { system: relevantSystem, messages };
}

// Non-streaming version (returns the whole reply).
export async function chat(
  claude: Anthropic,
  message: string,
  history: ChatMessage[],
  system: string = DEFAULT_SYSTEM_MESSAGE,
): Promise<string> {
  const response = await claude.messages.create({
    model: MODEL,
    max_tokens: 1000,
    ...buildMessages(message, history, system),
  });
  return response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

// Streaming version: yields each new piece of text, mirroring the Gradio `yield response` loop.
export async function* chatStream(
  claude: Anthropic,
  message: string,
  history: ChatMessage[],
  system: string = DEFAULT_SYSTEM_MESSAGE,
): AsyncGenerator<string> {
  const stream = claude.messages.stream({
    model: MODEL,
    max_tokens: 1000,
    ...buildMessages(message, history, system),
  });
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield event.delta.text;
  }
}

async function main(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("ANTHROPIC_API_KEY not set - this demo needs it. See .env.example.");
    return;
  }
  const claude = new Anthropic();
  const history: ChatMessage[] = [];
  const reply = await chat(claude, "I'm looking to buy a hat", history);
  console.log("Assistant:", reply);
}

// Only run the demo when this file is executed directly, not when imported.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
