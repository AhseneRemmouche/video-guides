// Port of app/core/ai_agent.py: a LangGraph ReAct agent (LangChain's createAgent) with optional Tavily search.
import { createAgent } from "langchain";
import { AIMessage, type BaseMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { ChatGroq } from "@langchain/groq";
import { ChatAnthropic } from "@langchain/anthropic";
import { TavilySearch } from "@langchain/tavily";

// Swappable in tests (the Python tests use monkeypatch for the same thing).
export const deps = {
  getLlm(llmId: string): BaseChatModel {
    if (llmId.startsWith("claude")) return new ChatAnthropic({ model: llmId, maxTokens: 2048 });
    return new ChatGroq({ model: llmId });
  },
  getSearchTools(allowSearch: boolean): StructuredToolInterface[] {
    return allowSearch ? [new TavilySearch({ maxResults: 2 })] : [];
  },
};

export async function getResponseFromAiAgents(
  llmId: string, query: string[], allowSearch: boolean, systemPrompt: string,
): Promise<string> {
  const llm = deps.getLlm(llmId);

  const tools = deps.getSearchTools(allowSearch);

  const agent = createAgent({ model: llm, tools, systemPrompt });

  const state = { messages: query.map((q) => ({ role: "user", content: q })) };

  const response = await agent.invoke(state);

  const messages: BaseMessage[] = response.messages;

  const aiMessages = messages.filter((m) => AIMessage.isInstance(m)).map((m) => m.text);

  return aiMessages[aiMessages.length - 1];
}
