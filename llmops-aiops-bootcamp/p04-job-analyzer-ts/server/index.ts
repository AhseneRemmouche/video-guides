// Start the API with OpenAI, as in the course (npm run api). LLM_PROVIDER=fake runs it offline.
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { makeChat } from "./llm.js";
import { makeFakeChat } from "./fakeLlm.js";

const fake = process.env.LLM_PROVIDER === "fake";
const app = createApp(
  fake
    ? { label: "Fake model", keyName: "none", makeChat: () => makeFakeChat() }
    : { label: "OpenAI", keyName: "OPENAI_API_KEY", makeChat },
);
const port = Number(process.env.PORT ?? 8501);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () =>
  console.log(`Job analyzer API on http://localhost:${port} (${fake ? "fake model" : "OpenAI"})`));
