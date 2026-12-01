// Topic 4: agentic RAG (grade, rewrite the query, retry) and multi-agent RAG
// (specialist retriever agents + a synthesizer). Python uses ChromaDB; here a tiny
// in-memory vector store does the same job so the script needs no database server.
// Run: npm run rag
import { ask, askJson, cosine, embed } from "./llm.js";

const POLICY_DOCS = [
  "Returns: customers may return any item within 30 days of delivery for a full refund.",
  "Opened electronics can be returned within 14 days, minus a 10% restocking fee.",
  "Refunds are paid to the original payment method within 5 business days.",
  "Furniture over 25 kg is collected from the customer's home for a 40 euro fee.",
  "Warranty: all products carry a 2-year manufacturer warranty against defects.",
];
const PRODUCT_DOCS = [
  "The Aero laptop weighs 1.2 kg, has 16 GB RAM and a 14-inch screen. Price 1200 euros.",
  "The Studio headphones offer noise cancelling and 30 hours of battery. Price 150 euros.",
  "The Oak desk weighs 32 kg and measures 140 x 70 cm. Price 300 euros.",
  "The Flex chair weighs 12 kg, has adjustable arms and lumbar support. Price 120 euros.",
];

type Collection = { docs: string[]; vectors: number[][] };

async function makeCollection(docs: string[]): Promise<Collection> {
  return { docs, vectors: await embed(docs) };
}

async function retrieve(c: Collection, query: string, k = 2): Promise<string[]> {
  const [q] = await embed([query]);
  return c.docs
    .map((doc, i) => ({ doc, score: cosine(q, c.vectors[i]) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.doc);
}

const policies = await makeCollection(POLICY_DOCS);
const products = await makeCollection(PRODUCT_DOCS);

// ---------------------------------------------------------------- agentic RAG
async function grade(question: string, chunks: string[]): Promise<boolean> {
  const verdict = await askJson<{ relevant?: boolean; reason?: string }>(
    `Question: ${question}\nRetrieved text:\n${chunks.join("\n")}\n` +
      'Does the retrieved text contain the facts needed to answer? Reply as JSON: {"relevant": true or false, "reason": "..."}',
  );
  console.log("    grade:", JSON.stringify(verdict));
  return Boolean(verdict.relevant);
}

async function rewrite(question: string, chunks: string[]): Promise<string> {
  const q = await ask(
    `This search query did not find the answer: ${question}\nIt found only: ${JSON.stringify(chunks)}\n` +
      "Rewrite it as a short search query using the words a store policy document would use. Reply with the new query only.",
  );
  return q.trim().replace(/^"|"$/g, "");
}

async function agenticRag(question: string, maxTries = 3): Promise<string> {
  let query = question;
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    const chunks = await retrieve(policies, query);
    console.log(`  try ${attempt} query=${JSON.stringify(query)}\n    got: ${JSON.stringify(chunks)}`);
    if (await grade(question, chunks)) {
      return ask(`Answer using only this text:\n${JSON.stringify(chunks)}\n\nQuestion: ${question}`);
    }
    if (attempt < maxTries) query = await rewrite(query, chunks); // reflect, reformulate, retry
  }
  return "I could not find this in the documents.";
}

// ---------------------------------------------------------------- multi-agent RAG
async function retrieverAgent(name: string, focus: string, c: Collection, question: string): Promise<string> {
  const chunks = await retrieve(c, question, 2);
  const report = await ask(
    `You are the ${name} specialist. Your job: ${focus}\n` +
      `Using only these documents:\n${JSON.stringify(chunks)}\n` +
      `Report every fact from them that touches this question, with exact numbers: ${question}`,
  );
  console.log(`  [${name} agent] ${report.trim().slice(0, 220)}`);
  return report;
}

async function multiAgentRag(question: string): Promise<string> {
  // The two specialists work in parallel.
  const [policy, product] = await Promise.all([
    retrieverAgent("store policy", "report the return rules, time limits and fees.", policies, question),
    retrieverAgent("product catalogue", "report the product's specifications (weight, size, price), even if they seem unrelated.", products, question),
  ]);
  return ask(
    "You are the synthesizer. Combine the specialists' reports into one decision. " +
      "Apply each policy rule to the product facts (for example compare weights to limits).\n" +
      `policy report: ${policy}\nproduct report: ${product}\n\n` +
      `Question: ${question}\nGive the decision and the reasons in 2-3 sentences.`,
  );
}

console.log("########## Agentic RAG ##########");
let q = "I opened my headphones last week and don't like them. Can I send them back, and what does it cost?";
console.log("Q:", q);
console.log("A:", await agenticRag(q));

console.log("\n########## Multi-agent RAG ##########");
q = "I want to return the Oak desk I bought 10 days ago. Will I pay a collection fee?";
console.log("Q:", q);
console.log("A:", await multiAgentRag(q));
