import "dotenv/config";

// Same names and values as flipkart/config.py
export const Config = {
  ASTRA_DB_API_ENDPOINT: process.env.ASTRA_DB_API_ENDPOINT ?? "",
  ASTRA_DB_APPLICATION_TOKEN: process.env.ASTRA_DB_APPLICATION_TOKEN ?? "",
  ASTRA_DB_KEYSPACE: process.env.ASTRA_DB_KEYSPACE ?? "default_keyspace",
  GROQ_API_KEY: process.env.GROQ_API_KEY ?? "",
  HF_TOKEN: process.env.HUGGINGFACEHUB_API_TOKEN ?? process.env.HF_TOKEN ?? "",
  EMBEDDING_MODEL: "BAAI/bge-base-en-v1.5",
  RAG_MODEL: "llama-3.1-8b-instant",
} as const;
