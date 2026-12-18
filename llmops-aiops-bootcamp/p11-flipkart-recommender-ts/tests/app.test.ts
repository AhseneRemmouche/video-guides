import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { DataConverter } from "../src/dataConverter.js";
import { DataIngestor } from "../src/dataIngestion.js";
import { RAGChainBuilder } from "../src/ragChain.js";
import { createApp } from "../src/app.js";
import { HashEmbeddings, RecordingChatModel } from "./fakes.js";

const embeddings = new HashEmbeddings();
const memoryStore = async (e: any) => new MemoryVectorStore(e);

test("converter: 450 reviews, 9 products", () => {
  const docs = new DataConverter("data/flipkart_product_review.csv").convert();
  assert.equal(docs.length, 450);
  assert.equal(new Set(docs.map((d) => d.metadata.product_name)).size, 9);
  assert.ok(docs[0].pageContent.startsWith("1-more flexible"));
});

test("ingestor: loadExisting=true adds nothing, false adds 450", async () => {
  const empty = (await new DataIngestor(memoryStore, embeddings).ingest(true)) as MemoryVectorStore;
  assert.equal(empty.memoryVectors.length, 0);
  const full = (await new DataIngestor(memoryStore, embeddings).ingest(false)) as MemoryVectorStore;
  assert.equal(full.memoryVectors.length, 450);
});

test("rag chain: first question answers directly, follow-up is rephrased with history", async () => {
  const store = await new DataIngestor(memoryStore, embeddings).ingest(false);
  const model = new RecordingChatModel({ responses: ["answer 1", "rephrased", "answer 2"] });
  const builder = new RAGChainBuilder(store, model);
  const chain = await builder.buildChain();
  const cfg = { configurable: { sessionId: "s1" } };
  const r1 = await chain.invoke({ input: "Which realme buds have the best bass?" }, cfg);
  assert.equal(r1.answer, "answer 1");
  assert.equal(r1.context.length, 3);
  assert.equal(model.seen.length, 1);
  const r2 = await chain.invoke({ input: "And how is its battery?" }, cfg);
  assert.equal(r2.answer, "answer 2");
  assert.equal(model.seen.length, 3);
  assert.deepEqual(model.seen[1][0], ["system", "Given the chat history and user question, rewrite it as a standalone question."]);
  assert.equal((await builder.historyStore["s1"].getMessages()).length, 4);
});

test("express app: /, /get and /metrics", async () => {
  const store = await new DataIngestor(memoryStore, embeddings).ingest(false);
  const model = new RecordingChatModel({ responses: ["hello from the fake model"] });
  const app = await createApp({ vectorStore: store, model });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /Flipkart Chatbot/);
    const css = await fetch(`${base}/static/style.css`);
    assert.equal(css.status, 200);
    const answer = await fetch(`${base}/get`, { method: "POST", body: new URLSearchParams({ msg: "Suggest gaming headphones" }) });
    assert.equal(await answer.text(), "hello from the fake model");
    assert.equal((await fetch(`${base}/get`, { method: "POST", body: new URLSearchParams({}) })).status, 400);
    const metrics = await fetch(`${base}/metrics`);
    assert.match(metrics.headers.get("content-type") ?? "", /text\/plain/);
    const text = await metrics.text();
    assert.match(text, /^http_requests_total 1$/m);
    assert.match(text, /^predictions_total 1$/m);
    assert.match(text, /# TYPE process_cpu_seconds_total counter/);
  } finally {
    server.close();
  }
});
