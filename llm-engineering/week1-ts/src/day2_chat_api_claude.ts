// Day 2 - Calling model APIs three ways, Claude edition (TypeScript port of day2_chat_api.py)
// 1) Claude's raw HTTPS endpoint, 2) the Anthropic client library, 3) other providers
//    with their own APIs (Google Gemini and a local Ollama model) - no OpenAI key anywhere.
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.ANTHROPIC_API_KEY;

// --- 1. Calling the raw HTTP endpoint directly --------------------------------
// This is all the Anthropic library does under the hood: an HTTPS POST with a JSON body.
const payload = {
  model: "claude-haiku-5-5",
  max_tokens: 1000, // required by Claude
  messages: [{ role: "user", content: "Tell me a fun fact" }],
};

const raw = await fetch("https://api.anthropic.com/v1/messages", {
  method: "POST",
  headers: {
    "x-api-key": apiKey ?? "", // Claude uses x-api-key, not "Authorization: Bearer"
    "anthropic-version": "2023-06-01", // the API version header is required
    "content-type": "application/json",
  },
  body: JSON.stringify(payload),
});
const rawJson = (await raw.json()) as {
  content: { type: string; text?: string }[];
};
console.log(rawJson.content.find((b) => b.type === "text")?.text);

// --- 2. The same call with the Anthropic client library -----------------------
// The library is a thin wrapper around the call above - no model code lives in it.
const claude = new Anthropic();
const response = await claude.messages.create({
  model: "claude-haiku-5-5",
  max_tokens: 1000,
  messages: [{ role: "user", content: "Tell me a fun fact" }],
});
console.log(response.content.find((b) => b.type === "text")?.text);

// --- 3. Other providers -------------------------------------------------------
// Each provider also has its own API and SDK; the request shape is very similar.

// Google Gemini (optional - needs GOOGLE_API_KEY in your .env)
if (process.env.GOOGLE_API_KEY) {
  const gemini = new GoogleGenAI({}); // reads GOOGLE_API_KEY from the environment
  const geminiResponse = await gemini.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: "Tell me a fun fact",
  });
  console.log(geminiResponse.text);
}

// Ollama, running on your own machine (free, no API key), through its native /api/chat
// endpoint. First run `ollama pull llama3.2` in a terminal.
try {
  const ollama = await fetch("http://localhost:11434/api/chat", {
    method: "POST",
    body: JSON.stringify({
      model: "llama3.2",
      messages: [{ role: "user", content: "Tell me a fun fact" }],
      stream: false,
    }),
  });
  const ollamaJson = (await ollama.json()) as { message: { content: string } };
  console.log(ollamaJson.message.content);
} catch {
  console.log("(Ollama is not running on localhost:11434 - skipped)");
}
