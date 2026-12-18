// Prints the cosine similarity the semantic cache sees for the Lecture 162 wordings (threshold 0.85).
import { cosineSimilarity } from "../src/cache.js";
import { embed } from "../src/embeddings.js";

const base = "What is artificial intelligence?";
const a = await embed(base);
for (const other of ["Explain what artificial intelligence is", "Tell me about artificial intelligence",
  "What is AI?", "What is artificial intelligence", "History of the Roman empire"]) {
  const s = cosineSimilarity(a, await embed(other));
  console.log(`${s.toFixed(3)}  ${s >= 0.85 ? "HIT " : "miss"}  '${other}'`);
}
console.log(`embedding size: ${a.length}`);
