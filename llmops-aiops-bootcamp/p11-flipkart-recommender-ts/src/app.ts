import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Counter, collectDefaultMetrics, register } from "prom-client";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { VectorStore } from "@langchain/core/vectorstores";
import { DataIngestor } from "./dataIngestion.js";
import { RAGChainBuilder } from "./ragChain.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

collectDefaultMetrics(); // process_cpu_seconds_total, nodejs_heap_size_used_bytes, ... (Python: python_gc_*, process_*)
export const REQUEST_COUNT = new Counter({ name: "http_requests_total", help: "Total HTTP Request" });
export const PREDICTION_COUNT = new Counter({ name: "predictions_total", help: "Total chatbot answers" });

export async function createApp(deps: { vectorStore?: VectorStore; model?: BaseChatModel } = {}) {
  const app = express();
  app.use(express.urlencoded({ extended: false }));
  app.use("/static", express.static(path.join(ROOT, "static")));

  const vectorStore = deps.vectorStore ?? (await new DataIngestor().ingest(true));
  const ragChain = await new RAGChainBuilder(vectorStore, deps.model).buildChain();

  app.get("/", (_req, res) => {
    REQUEST_COUNT.inc();
    res.sendFile(path.join(ROOT, "templates", "index.html"));
  });

  app.post("/get", async (req, res) => {
    const userInput: string | undefined = req.body?.msg;
    if (!userInput) {
      res.status(400).send("Bad Request: missing msg");
      return;
    }
    const result = await ragChain.invoke(
      { input: userInput },
      { configurable: { sessionId: "user-session" } },
    );
    PREDICTION_COUNT.inc();
    res.type("text/plain").send(result.answer);
  });

  app.get("/metrics", async (_req, res) => {
    res.set("Content-Type", register.contentType);
    res.send(await register.metrics());
  });

  return app;
}
