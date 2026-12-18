import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage } from "@langchain/core/messages";
import { deps, getResponseFromAiAgents } from "../src/agent.js";
import { FakeToolCallingModel, fakeSearch } from "./fakes.js";

process.env.GROQ_API_KEY ??= "fake-key-for-tests";
process.env.ANTHROPIC_API_KEY ??= "fake-key-for-tests";

test("answer without search; the system prompt comes first", async () => {
  const model = new FakeToolCallingModel([new AIMessage("Hello from the fake model.")]);
  deps.getLlm = () => model;
  const answer = await getResponseFromAiAgents("openai/gpt-oss-120b", ["What is new in AI?"], false, "You are a helpful assistant.");
  assert.equal(answer, "Hello from the fake model.");
  assert.deepEqual(model.seen[0].map((m) => m.type), ["system", "human"]);
  assert.equal(model.seen[0][0].text, "You are a helpful assistant.");
});

test("with search: model -> tool -> model", async () => {
  const model = new FakeToolCallingModel([
    new AIMessage({ content: "", tool_calls: [{ name: "tavily_search", args: { query: "AI news" }, id: "call_1" }] }),
    new AIMessage("Summary of the search results."),
  ]);
  deps.getLlm = () => model;
  deps.getSearchTools = (allow) => (allow ? [fakeSearch] : []);
  const answer = await getResponseFromAiAgents("openai/gpt-oss-120b", ["Latest AI news?"], true, "You are a news agent.");
  assert.equal(answer, "Summary of the search results.");
  assert.equal(model.seen.length, 2);
  const last = model.seen[1].at(-1)!;
  assert.equal(last.type, "tool");
  assert.match(String(last.content), /AI news/);
});
