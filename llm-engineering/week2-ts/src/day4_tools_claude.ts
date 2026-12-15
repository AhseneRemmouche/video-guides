// Day 4 - Tools / Claude tool use (no OpenAI key)
// An airline assistant (FlightAI) that can look up ticket prices. Claude decides when
// it needs the tool (stop_reason "tool_use"), we run the real function, send the
// result back as a "tool_result" block, and Claude turns it into a courteous reply.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-haiku-5-5";

export const SYSTEM_MESSAGE =
  "You are a helpful assistant for an Airline called FlightAI. " +
  "Give short, courteous answers, no more than 1 sentence. " +
  "Always be accurate. If you don't know the answer, say so.";

// The "database" of ticket prices (a plain object stands in for the Python sqlite table).
const ticketPrices: Record<string, string> = {
  london: "$799",
  paris: "$899",
  tokyo: "$1400",
  berlin: "$499",
};

export function getTicketPrice(destinationCity: string): string {
  console.log(`Tool called for city ${destinationCity}`);
  const price = ticketPrices[destinationCity.toLowerCase()] ?? "Unknown ticket price";
  return `The price of a ticket to ${destinationCity} is ${price}`;
}

// The JSON schema that describes our function to Claude: input_schema, no "function" wrapper.
export const priceFunction: Anthropic.Tool = {
  name: "get_ticket_price",
  description: "Get the price of a return ticket to the destination city.",
  input_schema: {
    type: "object",
    properties: {
      destination_city: {
        type: "string",
        description: "The city that the customer wants to travel to",
      },
    },
    required: ["destination_city"],
    additionalProperties: false,
  },
};

export const tools: Anthropic.Tool[] = [priceFunction];

// Run each tool Claude asked for and build the matching `tool_result` blocks.
export function handleToolCalls(content: Anthropic.ContentBlock[]): Anthropic.ToolResultBlockParam[] {
  const results: Anthropic.ToolResultBlockParam[] = [];
  for (const block of content) {
    if (block.type === "tool_use" && block.name === "get_ticket_price") {
      const args = block.input as { destination_city: string }; // already an object
      const priceDetails = getTicketPrice(args.destination_city);
      results.push({ type: "tool_result", tool_use_id: block.id, content: priceDetails });
    }
  }
  return results;
}

// The full tool-call loop: ask Claude; while it wants tools, run them and ask again.
export async function chat(claude: Anthropic, message: string): Promise<string> {
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: message }];
  const ask = () =>
    claude.messages.create({ model: MODEL, max_tokens: 1000, system: SYSTEM_MESSAGE, messages, tools });
  let response = await ask();

  while (response.stop_reason === "tool_use") {
    messages.push({ role: "assistant", content: response.content });
    // all results go back in ONE user message
    messages.push({ role: "user", content: handleToolCalls(response.content) });
    response = await ask();
  }
  return response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

async function main(): Promise<void> {
  // Offline-safe sanity check: the tool runs without any network call.
  console.log(getTicketPrice("London"));
  console.log("Tool schema:", JSON.stringify(priceFunction, null, 2));

  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("\nANTHROPIC_API_KEY not set - skipping the live tool-call loop. See .env.example.");
    return;
  }
  const claude = new Anthropic();
  const reply = await chat(claude, "How much is a ticket to Tokyo?");
  console.log("Assistant:", reply);
}

// Only run the demo when this file is executed directly, not when imported.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
