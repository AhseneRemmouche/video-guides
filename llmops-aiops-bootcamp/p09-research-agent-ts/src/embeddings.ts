// all-MiniLM-L6-v2 in Node (Transformers.js, ONNX). Same model and 384 numbers per text as the Python
// SentenceTransformer: mean pooling + normalisation. Loaded ONCE and shared by cache.ts, memory.ts and
// output.ts (the Python files each load their own copy).
import { pipeline, type FeatureExtractionPipeline } from "@huggingface/transformers";

let extractor: Promise<FeatureExtractionPipeline> | null = null;

export async function embed(text: string): Promise<number[]> {
  extractor ??= pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2", { dtype: "fp32" });
  const output = await (await extractor)(text, { pooling: "mean", normalize: true });
  return Array.from(output.data as Float32Array);
}

/** pgvector's text format: "[0.1,0.2,...]" (what str(list) gives in Python). */
export const toVector = (values: number[]) => JSON.stringify(values);
