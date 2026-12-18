// Start the API with Claude or Gemini (npm run api:claude). LLM_PROVIDER picks: claude (default) or gemini.
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { makeChat, type Provider } from "./llm_claude.js";

const provider: Provider = process.env.LLM_PROVIDER === "gemini" ? "gemini" : "claude";
const app = createApp({
  label: provider === "gemini" ? "Gemini" : "Claude",
  keyName: provider === "gemini" ? "GOOGLE_API_KEY" : "ANTHROPIC_API_KEY",
  makeChat: (apiKey) => makeChat(provider, apiKey),
});
const port = Number(process.env.PORT ?? 8501);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () =>
  console.log(`Job analyzer API on http://localhost:${port} (${provider})`));
