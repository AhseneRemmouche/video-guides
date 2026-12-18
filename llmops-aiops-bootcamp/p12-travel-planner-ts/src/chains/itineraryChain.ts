// Port of src/chains/itinerary_chain.py with LangChain.js.
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { ChatAnthropic } from "@langchain/anthropic";
import { ChatGroq } from "@langchain/groq";
import { GROQ_API_KEY, GROQ_MODEL, LLM_PROVIDER } from "../config.js";

export function makeLlm(): BaseChatModel {
  if (LLM_PROVIDER === "claude") return new ChatAnthropic({ model: "claude-haiku-5-5", maxTokens: 4000 });
  return new ChatGroq({ apiKey: GROQ_API_KEY, model: GROQ_MODEL, temperature: 0.3 });
}

let llm: BaseChatModel | undefined; // created on first use, so tests can swap in a fake model first
export function setLlm(model: BaseChatModel) {
  llm = model;
}

export const itineraryPrompt = ChatPromptTemplate.fromMessages([
  ["system", "You are a helpful travel asssistant. Create a day trip itineary for {city} based on user's interest : {interests}. Provide a brief , bulleted itineary"],
  ["human", "Create a itineary for my day trip"],
]);

export async function generateItinerary(city: string, interests: string[]): Promise<string> {
  llm ??= makeLlm();
  const messages = await itineraryPrompt.formatMessages({ city, interests: interests.join(", ") });
  const response = await llm.invoke(messages);
  const content = response.content;
  if (typeof content === "string") return content;
  // a list of blocks (Claude can answer this way): keep the text parts
  return content.map((b) => (b.type === "text" && "text" in b ? String(b.text) : "")).join("");
}
