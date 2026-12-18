import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { VectorStore } from "@langchain/core/vectorstores";
import { ChatPromptTemplate, MessagesPlaceholder } from "@langchain/core/prompts";
import { RunnablePassthrough, RunnableSequence, RunnableWithMessageHistory } from "@langchain/core/runnables";
import { BaseChatMessageHistory, InMemoryChatMessageHistory } from "@langchain/core/chat_history";
import type { BaseMessage } from "@langchain/core/messages";
import type { DocumentInterface } from "@langchain/core/documents";
import { ChatGroq } from "@langchain/groq";
import { createHistoryAwareRetriever } from "@langchain/classic/chains/history_aware_retriever";
import { createStuffDocumentsChain } from "@langchain/classic/chains/combine_documents";
import { Config } from "./config.js";

type ChainInput = { input: string; chat_history?: BaseMessage[] };

// Port of flipkart/rag_chain.py: same prompts, same k=3, same chain functions
export class RAGChainBuilder {
  model: BaseChatModel;
  historyStore: Record<string, BaseChatMessageHistory> = {};

  constructor(private vectorStore: VectorStore, model?: BaseChatModel) {
    this.model = model ?? new ChatGroq({ model: Config.RAG_MODEL, temperature: 0.5, apiKey: Config.GROQ_API_KEY });
  }

  private getHistory = (sessionId: string): BaseChatMessageHistory => {
    if (!(sessionId in this.historyStore)) {
      this.historyStore[sessionId] = new InMemoryChatMessageHistory();
    }
    return this.historyStore[sessionId];
  };

  async buildChain() {
    const retriever = this.vectorStore.asRetriever({ k: 3 });

    const contextPrompt = ChatPromptTemplate.fromMessages([
      ["system", "Given the chat history and user question, rewrite it as a standalone question."],
      new MessagesPlaceholder("chat_history"),
      ["human", "{input}"],
    ]);

    const qaPrompt = ChatPromptTemplate.fromMessages([
      [
        "system",
        "You're an e-commerce bot answering product-related queries using reviews and titles.\n" +
          "Stick to context. Be concise and helpful.\n\nCONTEXT:\n{context}\n\nQUESTION: {input}",
      ],
      new MessagesPlaceholder("chat_history"),
      ["human", "{input}"],
    ]);

    const historyAwareRetriever = await createHistoryAwareRetriever({
      llm: this.model,
      retriever,
      rephrasePrompt: contextPrompt,
    });

    const questionAnswerChain = await createStuffDocumentsChain({ llm: this.model, prompt: qaPrompt });

    // Same as Python's create_retrieval_chain. (createRetrievalChain from @langchain/classic 1.0.66 treats
    // any runnable as a plain retriever and hands it only the question string, which breaks the
    // history-aware retriever, so the two steps are written out here.)
    const ragChain = RunnableSequence.from<ChainInput, ChainInput & { context: DocumentInterface[]; answer: string }>([
      RunnablePassthrough.assign({
        context: (i: ChainInput, config) =>
          historyAwareRetriever.invoke({ input: i.input, chat_history: i.chat_history ?? [] }, config),
        chat_history: (input: ChainInput) => input.chat_history ?? [],
      }),
      RunnablePassthrough.assign({ answer: questionAnswerChain }),
    ]);

    return new RunnableWithMessageHistory({
      runnable: ragChain,
      getMessageHistory: this.getHistory,
      inputMessagesKey: "input",
      historyMessagesKey: "chat_history",
      outputMessagesKey: "answer",
    });
  }
}
