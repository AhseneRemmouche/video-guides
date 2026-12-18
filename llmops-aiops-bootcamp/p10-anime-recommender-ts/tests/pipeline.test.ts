import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { AddressInfo } from "node:net";
import type { CallbackManagerForLLMRun } from "@langchain/core/callbacks/manager";
import type { BaseMessage } from "@langchain/core/messages";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { main as buildStore } from "../src/buildPipeline.ts";
import { AnimeRecommendationPipeline } from "../src/pipeline.ts";
import { makeServer } from "../src/server.ts";
import { VectorStoreBuilder } from "../src/vectorStore.ts";

const FAKE = "1. Fake Anime - a stand-in answer from the fake model.";

// Remembers the prompt it receives, so the test can check what the chain sent
class RecordingFake extends FakeListChatModel {
  lastPrompt = "";
  override async _generate(messages: BaseMessage[], options?: this["ParsedCallOptions"], runManager?: CallbackManagerForLLMRun) {
    this.lastPrompt = messages.map((m) => String(m.content)).join("\n");
    return super._generate(messages, options, runManager);
  }
}

test("build pipeline: one vector per row, twice gives the same count", { timeout: 600_000 }, async () => {
  const first = await buildStore();
  const second = await buildStore();
  const rows = readFileSync("data/anime_updated.csv", "utf-8").split("\n").filter(Boolean).length; // naive, no newlines in cells
  assert.ok(existsSync("vector_store/store.json"));
  assert.equal(first, second);
  assert.ok(first >= 260 && first <= rows - 1, `rows ${first}`);
});

test("retriever returns 4 rows, Naruto among them", async () => {
  const docs = await new VectorStoreBuilder("").asRetriever().invoke("ninja anime like Naruto");
  assert.equal(docs.length, 4);
  assert.ok(docs.some((d) => d.pageContent.includes("Naruto")));
});

test("recommendation pipeline with a fake LLM", async () => {
  const fake = new RecordingFake({ responses: [FAKE] });
  const answer = await new AnimeRecommendationPipeline("vector_store", fake).recommend("light hearted anime with school settings");
  assert.equal(answer, FAKE);
  assert.match(fake.lastPrompt, /You are an expert anime recommender/);
  assert.equal(fake.lastPrompt.split("combined_info: Title:").length - 1, 4);
});

test("HTTP server: page and /api/recommend", async () => {
  const server = makeServer(new AnimeRecommendationPipeline("vector_store", new RecordingFake({ responses: [FAKE] })));
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    assert.match(await (await fetch(base + "/")).text(), /Anime Recommender System/);
    const r = await fetch(base + "/api/recommend", { method: "POST", body: JSON.stringify({ query: "anime similar to Naruto" }) });
    assert.deepEqual(await r.json(), { answer: FAKE });
  } finally {
    server.close();
  }
});
