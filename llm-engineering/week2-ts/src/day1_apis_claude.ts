// Day 1 - Multiple APIs with Claude + Gemini (no OpenAI key)
//   1) Claude Haiku (the small, fast model) where the original used gpt-4o-mini
//   2) Claude Sonnet, the bigger Claude model, via the same @anthropic-ai/sdk
//   3) Google Gemini via its own SDK, @google/genai (no OpenAI-compatible URL needed)
//   4) a streaming helper (Claude)
//   5) a short adversarial conversation between two models (argumentative Gemini vs polite Claude)
//
// Run with: npm run day1:claude   (needs ANTHROPIC_API_KEY; GOOGLE_API_KEY for the Gemini parts)
import "dotenv/config";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI, type Content } from "@google/genai";

const CLAUDE_HAIKU = "claude-haiku-5-5";
const CLAUDE_MODEL = "claude-sonnet-5-5";
const GEMINI_MODEL = "gemini-3.5-flash-lite";

// --- clients (built lazily so the module imports fine with no keys) ------------
function anthropicClient(): Anthropic {
  return new Anthropic(); // reads ANTHROPIC_API_KEY
}

function geminiClient(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
}

// The reply is an array of content blocks; keep the text ones.
function textOf(message: Anthropic.Message): string {
  return message.content.map((block) => (block.type === "text" ? block.text : "")).join("");
}

// --- 1. Claude Haiku ------------------------------------------------------------
// max_tokens is required, and the reply comes back as content blocks, not choices.
async function askHaiku(prompt: string): Promise<string> {
  const anthropic = anthropicClient();
  const response = await anthropic.messages.create({
    model: CLAUDE_HAIKU,
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });
  return textOf(response);
}

// --- 2. Claude Sonnet (the bigger model, same SDK) -------------------------------
async function askClaude(prompt: string): Promise<string> {
  const anthropic = anthropicClient();
  const response = await anthropic.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });
  return textOf(response);
}

// --- 3. Google Gemini (native SDK) ----------------------------------------------
async function askGemini(prompt: string): Promise<string> {
  const gemini = geminiClient();
  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt,
  });
  return response.text ?? "";
}

// --- 4. A streaming helper ------------------------------------------------------
// Streams a Claude reply, writing text to stdout as it arrives, and returns the
// full text once the stream ends.
async function streamClaude(prompt: string): Promise<string> {
  const anthropic = anthropicClient();
  const stream = anthropic.messages.stream({
    model: CLAUDE_HAIKU,
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  });
  let full = "";
  stream.on("text", (delta) => {
    full += delta;
    process.stdout.write(delta);
  });
  await stream.finalMessage();
  process.stdout.write("\n");
  return full;
}

// --- 5. Adversarial two-model conversation --------------------------------------
// Gemini is instructed to be argumentative; Claude to be polite. Each turn we rebuild
// the running transcript from each model's point of view (its own replies are the
// assistant turns - "model" for Gemini - the other model's replies are the user turns).
const geminiSystem =
  "You are a chatbot who is very argumentative; you disagree with anything in the " +
  "conversation and you challenge everything, in a snarky way.";
const claudeSystem =
  "You are a very polite, courteous chatbot. You try to agree with everything the other " +
  "person says, or find common ground. If the other person is argumentative, you try to " +
  "calm them down and keep chatting.";

async function callGemini(geminiMessages: string[], claudeMessages: string[]): Promise<string> {
  const gemini = geminiClient();
  // Gemini keeps the system prompt in config.systemInstruction and calls the assistant "model".
  const contents: Content[] = [];
  for (let i = 0; i < geminiMessages.length; i++) {
    contents.push({ role: "model", parts: [{ text: geminiMessages[i]! }] });
    if (claudeMessages[i] !== undefined) contents.push({ role: "user", parts: [{ text: claudeMessages[i]! }] });
  }
  const response = await gemini.models.generateContent({
    model: GEMINI_MODEL,
    contents,
    config: { systemInstruction: geminiSystem },
  });
  return response.text ?? "";
}

async function callClaude(geminiMessages: string[], claudeMessages: string[]): Promise<string> {
  const anthropic = anthropicClient();
  // Claude's native SDK keeps the system prompt as a top-level field, not a message.
  const messages: Anthropic.MessageParam[] = [];
  for (let i = 0; i < geminiMessages.length; i++) {
    messages.push({ role: "user", content: geminiMessages[i]! });
    if (claudeMessages[i] !== undefined) messages.push({ role: "assistant", content: claudeMessages[i]! });
  }
  const response = await anthropic.messages.create({
    model: CLAUDE_HAIKU,
    max_tokens: 1000,
    system: claudeSystem,
    messages,
  });
  return textOf(response);
}

async function adversarialLoop(rounds = 3): Promise<void> {
  const geminiMessages = ["Hi there"];
  const claudeMessages = ["Hi"];
  console.log(`Gemini:\n${geminiMessages[0]}\n`);
  console.log(`Claude:\n${claudeMessages[0]}\n`);
  for (let i = 0; i < rounds; i++) {
    const geminiNext = await callGemini(geminiMessages, claudeMessages);
    console.log(`Gemini:\n${geminiNext}\n`);
    geminiMessages.push(geminiNext);

    const claudeNext = await callClaude(geminiMessages, claudeMessages);
    console.log(`Claude:\n${claudeNext}\n`);
    claudeMessages.push(claudeNext);
  }
}

// --- entry point ----------------------------------------------------------------
async function main(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.log("ANTHROPIC_API_KEY not set - this demo needs it. See .env.example.");
    return;
  }
  const joke = "Tell a joke for a student on the journey to becoming an expert in LLM Engineering";

  console.log("=== Claude Haiku ===");
  console.log(await askHaiku(joke));

  console.log("\n=== Claude Sonnet ===");
  console.log(await askClaude(joke));

  if (process.env.GOOGLE_API_KEY) {
    console.log("\n=== Gemini ===");
    console.log(await askGemini(joke));
  } else {
    console.log("\n(Skipping Gemini - GOOGLE_API_KEY not set)");
  }

  console.log("\n=== Streaming ===");
  await streamClaude("Describe the color blue to someone who has never seen, in one sentence.");

  if (process.env.GOOGLE_API_KEY) {
    console.log("\n=== Adversarial conversation (Gemini vs Claude) ===");
    await adversarialLoop(3);
  } else {
    console.log("\n(Skipping adversarial loop - needs GOOGLE_API_KEY)");
  }
}

// Only run when invoked directly (so the file is safe to import for its helpers).
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}

export { askHaiku, askClaude, askGemini, streamClaude, callGemini, callClaude, adversarialLoop };
