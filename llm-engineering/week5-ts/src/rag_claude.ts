// Day 4 / Day 5 - The RAG pipeline, Claude version (no OpenAI key)
//
// Same pipeline as rag.ts: retrieve context, stuff it into the system prompt, ask the model.
//
//   retriever (MemoryVectorStore.asRetriever) -> context -> Claude (claude-haiku-5-5) -> answer
//
// The chat call uses the Anthropic SDK directly: this project is on LangChain.js 0.3, whose
// @langchain/anthropic 0.3 sends default temperature/top_p values that current Claude models
// reject. Key-guarded: it imports cleanly with no key; answer() needs ANTHROPIC_API_KEY.
import "dotenv/config";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import type { Document } from "@langchain/core/documents";
import type { MemoryVectorStore } from "langchain/vectorstores/memory";
import { buildVectorStore } from "./ingest_claude.js";

export const MODEL = "claude-haiku-5-5";
export const RETRIEVAL_K = 4;

export type ChatMessage = { role: "user" | "assistant"; content: string };
export type RagAnswer = { answer: string; sources: string[] };

export function hasAnthropicKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

const SYSTEM_PROMPT = `You are a knowledgeable, friendly assistant representing the company Insurellm.
You are chatting with a user about Insurellm, its employees and its products.
Answer only from the context extracts provided below. Be accurate, relevant and complete.
If the answer is not in the context, say you don't know.

Context:
{context}`;

// Build the store once and reuse it across calls (embedding every request would be wasteful).
let storePromise: Promise<MemoryVectorStore> | null = null;
function getStore(): Promise<MemoryVectorStore> {
  if (!storePromise) storePromise = buildVectorStore();
  return storePromise;
}

// Retrieve the most relevant chunks for a question.
export async function retrieve(question: string, k: number = RETRIEVAL_K): Promise<Document[]> {
  const store = await getStore();
  const retriever = store.asRetriever(k);
  return retriever.invoke(question);
}

// The core RAG call: retrieve context, put it in the system prompt, ask Claude.
export async function answer(question: string, history: ChatMessage[] = []): Promise<RagAnswer> {
  if (!hasAnthropicKey()) {
    throw new Error("ANTHROPIC_API_KEY is not set - the RAG pipeline needs it. See .env.example.");
  }

  const docs = await retrieve(question);
  const context = docs
    .map((d) => `Extract from ${d.metadata.source ?? "unknown"}:\n${d.pageContent}`)
    .join("\n\n");

  // The system prompt is a separate field; messages hold only user/assistant turns and end
  // with the user's question. max_tokens is required (and leaves room for any thinking).
  const claude = new Anthropic(); // reads ANTHROPIC_API_KEY
  const reply = await claude.messages.create({
    model: MODEL,
    max_tokens: 1000,
    system: SYSTEM_PROMPT.replace("{context}", context),
    messages: [...history, { role: "user", content: question }],
  });

  // De-duplicate the source filenames so the UI can show which docs were used.
  const sources = [...new Set(docs.map((d) => String(d.metadata.source ?? "unknown")))];
  const text = reply.content.find((b) => b.type === "text")?.text ?? "";
  return { answer: text, sources };
}

async function main(): Promise<void> {
  const question = process.argv.slice(2).join(" ") || "Who won the IIOTY award?";
  if (!hasAnthropicKey()) {
    console.log("ANTHROPIC_API_KEY not set - this demo needs it. See .env.example.");
    console.log(`Would ask: "${question}"`);
    return;
  }
  console.log(`Q: ${question}`);
  const { answer: a, sources } = await answer(question);
  console.log(`\nA: ${a}`);
  console.log(`\nSources: ${sources.join(", ")}`);
}

// Only run the demo when executed directly (npm run ask:claude), not when imported.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
