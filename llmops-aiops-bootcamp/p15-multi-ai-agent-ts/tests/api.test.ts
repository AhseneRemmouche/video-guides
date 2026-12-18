import { test } from "node:test";
import assert from "node:assert/strict";
import { AIMessage } from "@langchain/core/messages";
import { app } from "../src/api.js";
import { deps } from "../src/agent.js";
import { FakeToolCallingModel } from "./fakes.js";

const BODY = { model_name: "openai/gpt-oss-120b", system_prompt: "Be brief.", messages: ["Hi"], allow_search: false };
const post = (body: unknown) =>
  app.request("/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("valid request -> 200 {response}", async () => {
  deps.getLlm = () => new FakeToolCallingModel([new AIMessage("fake answer")]);
  const r = await post(BODY);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { response: "fake answer" });
});

test("unknown model -> 400", async () => {
  const r = await post({ ...BODY, model_name: "llama3-70b-8192" });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { detail: "Invalid model name" });
});

test("missing fields -> 422", async () => {
  const r = await post({ model_name: "openai/gpt-oss-120b" });
  assert.equal(r.status, 422);
  const locs = (await r.json()).detail.map((d: { loc: string[] }) => d.loc.at(-1)).sort();
  assert.deepEqual(locs, ["allow_search", "messages", "system_prompt"]);
});

test("agent error -> 500 with the message", async () => {
  deps.getLlm = () => { throw new Error("Groq is down"); };
  const r = await post(BODY);
  assert.equal(r.status, 500);
  assert.equal((await r.json()).detail, "Failed to get AI response | Error: Groq is down");
});

test("page, model list and health check", async () => {
  assert.match(await (await app.request("/")).text(), /Multi AI Agent using Groq and Tavily/);
  assert.deepEqual(await (await app.request("/models")).json(), ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "claude-haiku-5-5"]);
  assert.equal(await (await app.request("/healthz")).text(), "ok");
});
