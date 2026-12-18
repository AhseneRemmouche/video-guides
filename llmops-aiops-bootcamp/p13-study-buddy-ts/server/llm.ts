// get_groq_llm() + the provider switch. LLM_PROVIDER=groq (default) | claude | fake.
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { ChatGroq } from "@langchain/groq";
import { ChatAnthropic } from "@langchain/anthropic";
import { settings } from "./settings.js";

const FAKE_REPLIES = [
  '{"question": "What is the capital of France?", "options": ["London", "Berlin", "Paris", "Madrid"], "correct_answer": "Paris"}',
  '{"question": "The largest ocean on Earth is the _____ Ocean.", "answer": "Pacific"}',
];

export function getLlm(): BaseChatModel {
  if (settings.LLM_PROVIDER === "fake") return new FakeListChatModel({ responses: FAKE_REPLIES });
  if (settings.LLM_PROVIDER === "claude") {
    // No temperature for Claude; max tokens leaves room for one JSON question.
    return new ChatAnthropic({ apiKey: settings.ANTHROPIC_API_KEY, model: settings.CLAUDE_MODEL, maxTokens: 4000 });
  }
  return new ChatGroq({ apiKey: settings.GROQ_API_KEY, model: settings.MODEL_NAME, temperature: settings.TEMPERATURE });
}
