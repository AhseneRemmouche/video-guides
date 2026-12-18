import type { VectorStore } from "@langchain/core/vectorstores";
import type { EmbeddingsInterface } from "@langchain/core/embeddings";
import { AstraDBVectorStore } from "@langchain/community/vectorstores/astradb";
import { HuggingFaceInferenceEmbeddings } from "@langchain/community/embeddings/hf";
import { DataConverter } from "./dataConverter.js";
import { Config } from "./config.js";

// Port of flipkart/data_ingestion.py. The two factories can be replaced in tests.
export class DataIngestor {
  embedding: EmbeddingsInterface;

  constructor(
    private makeStore: (e: EmbeddingsInterface) => Promise<VectorStore> = (e) =>
      AstraDBVectorStore.fromExistingIndex(e, {
        collection: "flipkart_database",
        endpoint: Config.ASTRA_DB_API_ENDPOINT,
        token: Config.ASTRA_DB_APPLICATION_TOKEN,
        keyspace: Config.ASTRA_DB_KEYSPACE,
        collectionOptions: { vector: { dimension: 768, metric: "cosine" } },
      }),
    embedding?: EmbeddingsInterface,
  ) {
    this.embedding =
      embedding ?? new HuggingFaceInferenceEmbeddings({ model: Config.EMBEDDING_MODEL, apiKey: Config.HF_TOKEN });
  }

  async ingest(loadExisting = true): Promise<VectorStore> {
    const vstore = await this.makeStore(this.embedding);
    if (loadExisting) {
      return vstore;
    }

    const docs = new DataConverter("data/flipkart_product_review.csv").convert();

    await vstore.addDocuments(docs);

    return vstore;
  }
}
