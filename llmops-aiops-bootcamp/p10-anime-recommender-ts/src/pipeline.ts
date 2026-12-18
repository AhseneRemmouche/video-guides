import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { GROQ_API_KEY, MODEL_NAME } from "./config.ts";
import { CustomException } from "./customException.ts";
import { getLogger } from "./logger.ts";
import { AnimeRecommender } from "./recommender.ts";
import { VectorStoreBuilder } from "./vectorStore.ts";

const logger = getLogger("pipeline");

export class AnimeRecommendationPipeline {
  recommender: AnimeRecommender;

  constructor(persistDir = "vector_store", llm?: BaseChatModel) {
    try {
      logger.info("Intializing Recommdation Pipeline");
      const vectorBuilder = new VectorStoreBuilder("", persistDir);
      const retriever = vectorBuilder.asRetriever();
      this.recommender = new AnimeRecommender(retriever, GROQ_API_KEY, MODEL_NAME, llm);
      logger.info("Pipleine intialized sucesfully...");
    } catch (e) {
      logger.error(`Failed to intialize pipeline ${String(e)}`);
      throw new CustomException("Error during pipeline intialization", e);
    }
  }

  async recommend(query: string): Promise<string> {
    try {
      logger.info(`Recived a query ${query}`);
      const recommendation = await this.recommender.getRecommendation(query);
      logger.info("Recommendation generated sucesfulyy...");
      return recommendation;
    } catch (e) {
      logger.error(`Failed to get recommendation ${String(e)}`);
      throw new CustomException("Error during getting recommendation", e);
    }
  }
}
