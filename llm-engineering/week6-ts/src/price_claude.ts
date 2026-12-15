// Week 6 - The product pricer, Claude version (no OpenAI key).
// Given a product description, ask Claude for a dollar amount and parse a number
// out of the reply.
//
// The course fine-tunes gpt-4o-mini through OpenAI's fine-tuning API. Claude has no
// public fine-tuning API, so this version uses the closest substitute: a few-shot
// prompt (a handful of priced examples as earlier user/assistant turns) in front of
// the question. Real fine-tuning in this course is the open-source QLoRA path of
// Week 7. Set CLAUDE_MODEL to try another model; it defaults to Claude Haiku.
//
// Run with: npm run price:claude -- "<a product description>"   (needs ANTHROPIC_API_KEY)
import "dotenv/config";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

// The model that estimates the price: the cheap, fast Claude model stands in for
// gpt-4o-mini (and for the fine-tuned ft:gpt-4o-mini model of the course).
export const DEFAULT_MODEL = "claude-haiku-5-5";

export function priceModel(): string {
  return process.env.CLAUDE_MODEL || DEFAULT_MODEL;
}

// Same spirit as the lab: keep the model terse so the reply is easy to parse.
export const SYSTEM_PROMPT =
  "You estimate the price of the item. Reply only with the price in dollars.";

export function userPromptFor(description: string): string {
  return `How much does this item cost?\n\n${description}`;
}

// A clear error the server turns into a 400 and the CLI prints.
export class MissingKeyError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY is not set");
    this.name = "MissingKeyError";
  }
}

// Pull the first number out of a reply like "The price is $19.99" or "$1,234.50".
// Strips currency symbols and thousands separators; returns NaN if there is no number.
export function parsePrice(text: string): number {
  // Remove commas used as thousands separators (1,234.50 -> 1234.50).
  const cleaned = text.replace(/,/g, "");
  // First run of digits with an optional decimal part.
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  if (!match) return NaN;
  return Number(match[0]);
}

// The few-shot examples: what the fine-tuning JSONL would have held, as chat turns.
const EXAMPLES: [string, number][] = [
  ["Blue Yeti USB microphone for recording and streaming, tri-capsule, plug and play", 129.99],
  ["Logitech C920 HD Pro webcam, 1080p video with stereo audio", 69.99],
  ["Anker 737 power bank, 24,000mAh, 140W fast charging for laptops", 109.99],
];

export function fewShotMessages(): Anthropic.MessageParam[] {
  return EXAMPLES.flatMap(([text, price]): Anthropic.MessageParam[] => [
    { role: "user", content: userPromptFor(text) },
    { role: "assistant", content: `$${price.toFixed(2)}` },
  ]);
}

// --- the core: estimate a price for a product description --------------------
export async function estimatePrice(description: string): Promise<number> {
  if (!process.env.ANTHROPIC_API_KEY) throw new MissingKeyError();

  const claude = new Anthropic(); // reads ANTHROPIC_API_KEY
  const response = await claude.messages.create({
    model: priceModel(),
    system: SYSTEM_PROMPT, // the system prompt is its own field, not a message
    messages: [...fewShotMessages(), { role: "user", content: userPromptFor(description) }],
    // Required. Leave room: Haiku may think briefly before the number (no temperature on Claude).
    max_tokens: 1000,
  });

  const reply = response.content.find((b) => b.type === "text")?.text ?? "";
  return parsePrice(reply);
}

// --- CLI entry point ----------------------------------------------------------
const SAMPLE_DESCRIPTION =
  "Quadcast USB condenser microphone with tap-to-mute sensor, " +
  "built-in anti-vibration shock mount, and RGB lighting. Ideal for " +
  "streaming, podcasting, and gaming.";

async function main(): Promise<void> {
  const description = process.argv.slice(2).join(" ").trim() || SAMPLE_DESCRIPTION;

  if (!process.env.ANTHROPIC_API_KEY) {
    console.log(
      `${new MissingKeyError().message} - this demo needs it. See .env.example.`,
    );
    return;
  }

  console.log(`Estimating with ${priceModel()} (few-shot)...\n`);
  console.log(`Description: ${description}\n`);
  const price = await estimatePrice(description);
  console.log(`Estimated price: $${price.toFixed(2)}`);
}

// Only run when invoked directly (so the file is safe to import for its helpers).
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
