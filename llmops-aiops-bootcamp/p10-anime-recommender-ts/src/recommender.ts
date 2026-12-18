import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { Document } from "@langchain/core/documents";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { RunnablePassthrough, RunnableSequence, type Runnable } from "@langchain/core/runnables";
import { ChatGroq } from "@langchain/groq";
import { getAnimePrompt } from "./promptTemplate.ts";

// the "stuff" step: glue the retrieved rows into one context string
const formatDocs = (docs: Document[]) => docs.map((d) => d.pageContent).join("\n\n");

export class AnimeRecommender {
  llm: BaseChatModel;
  qaChain: Runnable<string, string>;

  // llm is optional: tests pass a fake model so no key and no network are needed
  constructor(retriever: Runnable<string, Document[]>, apiKey: string, modelName: string, llm?: BaseChatModel) {
    this.llm = llm ?? new ChatGroq({ apiKey, model: modelName, temperature: 0 });
    const prompt = getAnimePrompt();

    this.qaChain = RunnableSequence.from([
      { context: retriever.pipe(formatDocs), question: new RunnablePassthrough() },
      prompt,
      this.llm,
      new StringOutputParser(),
    ]);
  }

  async getRecommendation(query: string): Promise<string> {
    return this.qaChain.invoke(query);
  }
}
