import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parse } from "csv-parse/sync";
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";
import { Document } from "@langchain/core/documents";
import { RunnableLambda } from "@langchain/core/runnables";

// The same embedding model as the Python code (all-MiniLM-L6-v2), as an ONNX file that runs in Node
const MODEL = "Xenova/all-MiniLM-L6-v2";
let extractor: FeatureExtractionPipeline | undefined;

export async function embed(texts: string[]): Promise<number[][]> {
  extractor ??= await pipeline("feature-extraction", MODEL, { dtype: "fp32" });
  const out = await extractor(texts, { pooling: "mean", normalize: true });
  return out.tolist() as number[][];
}

type Item = { text: string; vector: number[] };

export class VectorStoreBuilder {
  csvPath: string;
  persistDir: string;

  constructor(csvPath: string, persistDir = "vector_store") {
    this.csvPath = csvPath;
    this.persistDir = persistDir;
  }

  async buildAndSaveVectorstore(): Promise<number> {
    // like CSVLoader: one document per row, text "combined_info: <value>"
    const rows: Record<string, string>[] = parse(readFileSync(this.csvPath, "utf-8"), { columns: true });
    const texts = rows.map((r) => `combined_info: ${r["combined_info"]}`);

    const items: Item[] = [];
    for (let i = 0; i < texts.length; i += 32) {          // 32 rows at a time
      const batch = texts.slice(i, i + 32);
      const vectors = await embed(batch);
      batch.forEach((text, j) => items.push({ text, vector: vectors[j]! }));
    }

    rmSync(this.persistDir, { recursive: true, force: true }); // fresh store, no duplicates
    mkdirSync(this.persistDir, { recursive: true });
    writeFileSync(path.join(this.persistDir, "store.json"), JSON.stringify({ model: MODEL, items }));
    return items.length;
  }

  loadVectorStore(): Item[] {
    return JSON.parse(readFileSync(path.join(this.persistDir, "store.json"), "utf-8")).items;
  }

  // like .as_retriever(): query text in, the k most similar documents out
  asRetriever(k = 4) {
    const items = this.loadVectorStore();
    return RunnableLambda.from(async (query: string): Promise<Document[]> => {
      const [q] = await embed([query]);
      return items
        .map((it) => ({ it, score: it.vector.reduce((s, v, i) => s + v * q![i]!, 0) })) // cosine (vectors are normalised)
        .sort((a, b) => b.score - a.score)
        .slice(0, k)
        .map(({ it }) => new Document({ pageContent: it.text }));
    });
  }
}
