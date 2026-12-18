// A fake tool-calling chat model and a fake search tool: no Groq, Anthropic or Tavily call.
import { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { ChatResult } from "@langchain/core/outputs";
import { tool } from "@langchain/core/tools";
import { z } from "zod";

export class FakeToolCallingModel extends BaseChatModel {
  seen: BaseMessage[][] = [];
  constructor(private replies: AIMessage[]) { super({}); }
  _llmType() { return "fake-tool-calling"; }
  bindTools() { return this as any; }
  async _generate(messages: BaseMessage[]): Promise<ChatResult> {
    this.seen.push([...messages]);
    const reply = this.replies[Math.min(this.seen.length - 1, this.replies.length - 1)];
    return { generations: [{ message: reply, text: reply.text }] };
  }
}

export const fakeSearch = tool(
  async ({ query }) => JSON.stringify({ results: [{ url: "https://example.com/a", content: `Result for ${query}` }] }),
  { name: "tavily_search", description: "Pretend web search", schema: z.object({ query: z.string() }) },
);
