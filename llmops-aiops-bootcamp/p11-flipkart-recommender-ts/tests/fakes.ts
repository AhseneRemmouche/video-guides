import { createHash } from "node:crypto";
import { Embeddings } from "@langchain/core/embeddings";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import type { BaseMessage } from "@langchain/core/messages";
import type { CallbackManagerForLLMRun } from "@langchain/core/callbacks/manager";

/** Deterministic bag-of-words vectors: tests the plumbing with no model and no network. */
export class HashEmbeddings extends Embeddings {
  constructor(private size = 256) {
    super({});
  }
  private vec(text: string): number[] {
    const v = new Array(this.size).fill(0);
    for (const w of text.toLowerCase().split(/\s+/).filter(Boolean)) {
      v[parseInt(createHash("md5").update(w).digest("hex").slice(0, 8), 16) % this.size] += 1;
    }
    const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
    return v.map((x) => x / n);
  }
  async embedDocuments(texts: string[]) {
    return texts.map((t) => this.vec(t));
  }
  async embedQuery(text: string) {
    return this.vec(text);
  }
}

/** FakeListChatModel that remembers the messages of every call (stand-in for Groq). */
export class RecordingChatModel extends FakeListChatModel {
  seen: Array<Array<[string, string]>> = [];
  async _generate(messages: BaseMessage[], options?: this["ParsedCallOptions"], runManager?: CallbackManagerForLLMRun) {
    this.seen.push(messages.map((m) => [m.getType(), String(m.content)]));
    return super._generate(messages, options, runManager);
  }
}
