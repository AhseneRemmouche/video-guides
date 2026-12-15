// Day 2 / Day 3 - Build the vector store, Claude version (no OpenAI key)
//
// Same steps as ingest.ts, with one change: Claude has no embeddings API, so the chunks
// are embedded locally and free by a small open-source model (all-MiniLM-L6-v2, run by
// @huggingface/transformers on your CPU; about 90 MB, downloaded once). It returns
// 384 numbers per chunk instead of OpenAI's 1,536.
//   - read the sample docs under knowledge/  (a hand-rolled DirectoryLoader)
//   - split them with RecursiveCharacterTextSplitter
//   - embed with LocalEmbeddings (Xenova/all-MiniLM-L6-v2)
//   - store the vectors in an in-memory MemoryVectorStore (no native deps, no Chroma server)
//
// Building the store needs no key at all; only rag_claude.ts needs ANTHROPIC_API_KEY.
import "dotenv/config";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Document } from "@langchain/core/documents";
import { Embeddings } from "@langchain/core/embeddings";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MemoryVectorStore } from "langchain/vectorstores/memory";
import { pipeline } from "@huggingface/transformers";

export const EMBEDDING_MODEL = "Xenova/all-MiniLM-L6-v2";

// knowledge/ sits next to src/ at the project root.
const KNOWLEDGE_DIR = fileURLToPath(new URL("../knowledge", import.meta.url));

// LangChain's Embeddings interface on top of a local feature-extraction pipeline.
export class LocalEmbeddings extends Embeddings {
  private extractor = pipeline("feature-extraction", EMBEDDING_MODEL);
  constructor() {
    super({});
  }
  async embedDocuments(texts: string[]): Promise<number[][]> {
    // mean pooling + normalising turns the per-token vectors into one vector per text
    const output = await (await this.extractor)(texts, { pooling: "mean", normalize: true });
    return output.tolist() as number[][];
  }
  async embedQuery(text: string): Promise<number[]> {
    return (await this.embedDocuments([text]))[0];
  }
}

// Walk a folder and return every .md / .txt file path (recursively).
function listDocFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...listDocFiles(full));
    } else if (/\.(md|txt)$/i.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

// A hand-rolled DirectoryLoader: one Document per file, tagged with its source
// path and a doc_type taken from the top-level folder (company / products / employees).
export function loadDocuments(): Document[] {
  const files = listDocFiles(KNOWLEDGE_DIR);
  return files.map((file) => {
    const rel = relative(KNOWLEDGE_DIR, file).replace(/\\/g, "/");
    const docType = rel.split("/")[0] ?? "general";
    return new Document({
      pageContent: readFileSync(file, "utf-8"),
      metadata: { source: rel, doc_type: docType },
    });
  });
}

// Split the documents into overlapping chunks, mirroring the Python chunk_size/overlap.
export async function splitDocuments(documents: Document[]): Promise<Document[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  return splitter.splitDocuments(documents);
}

// Build the in-memory vector store. No key needed: the embeddings run locally.
export async function buildVectorStore(): Promise<MemoryVectorStore> {
  const documents = loadDocuments();
  const chunks = await splitDocuments(documents);
  const embeddings = new LocalEmbeddings();
  return MemoryVectorStore.fromDocuments(chunks, embeddings);
}

async function main(): Promise<void> {
  const documents = loadDocuments();
  console.log(`Loaded ${documents.length} documents from knowledge/`);
  const chunks = await splitDocuments(documents);
  console.log(`Split into ${chunks.length} chunks`);

  const store = await buildVectorStore();
  // MemoryVectorStore keeps vectors on `memoryVectors`; report how many we embedded.
  const dims = store.memoryVectors[0]?.embedding.length ?? 0;
  console.log(`Vector store built with ${store.memoryVectors.length} vectors of ${dims} dimensions (model: ${EMBEDDING_MODEL}).`);
}

// Only run when executed directly (npm run ingest:claude), not when imported by rag_claude.ts.
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
