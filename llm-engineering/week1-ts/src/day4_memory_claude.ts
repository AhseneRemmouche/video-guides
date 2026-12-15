// Day 4 - The illusion of memory, Claude edition (TypeScript port of day4_memory.py)
// Every call to an LLM is stateless: it remembers nothing between calls. We create
// the feeling of memory by sending the whole conversation back every time.
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";

const claude = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
const MODEL = "claude-haiku-5-5"; // the cheap, fast Claude model (gpt-4o-mini in the video)
const system = "You are a helpful assistant"; // Claude takes the system prompt separately

// First call: we tell it our name.
let messages: Anthropic.MessageParam[] = [
  { role: "user", content: "Hi! I'm Ed!" },
];
let response = await claude.messages.create({ model: MODEL, max_tokens: 1000, system, messages });
console.log(response.content.find((b) => b.type === "text")?.text);

// Second call, on its own: it has no idea who we are - the first call is forgotten.
messages = [
  { role: "user", content: "What's my name?" },
];
response = await claude.messages.create({ model: MODEL, max_tokens: 1000, system, messages });
console.log(response.content.find((b) => b.type === "text")?.text);

// Fix: replay the whole conversation, including the assistant's earlier reply.
messages = [
  { role: "user", content: "Hi! I'm Ed!" },
  { role: "assistant", content: "Hi Ed! How can I assist you today?" },
  { role: "user", content: "What's my name?" },
];
response = await claude.messages.create({ model: MODEL, max_tokens: 1000, system, messages });
console.log(response.content.find((b) => b.type === "text")?.text);
