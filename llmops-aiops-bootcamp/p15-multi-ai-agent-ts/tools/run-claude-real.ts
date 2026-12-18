// One real call through the agent with Claude (no web search). Needs ANTHROPIC_API_KEY in .env.
// Run:  npx tsx --env-file=.env tools/run-claude-real.ts
import { getResponseFromAiAgents } from "../src/agent.js";

const answer = await getResponseFromAiAgents(
  "claude-haiku-5-5",
  ["In two sentences: why does an AI agent need a web search tool?"],
  false,
  "You are a helpful teacher for beginners.",
);
console.log(answer);
