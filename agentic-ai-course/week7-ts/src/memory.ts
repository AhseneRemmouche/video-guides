// Topic 5: long-term memory with semantic, episodic and procedural memory,
// stored in SQLite (node:sqlite) so it survives between runs.
// Run twice:  npm run memory -- session1   then   npm run memory -- session2
import { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import { ask, askJson, cosine, embed } from "./llm.js";

const db = new DatabaseSync("memory.db");
db.exec(`
  CREATE TABLE IF NOT EXISTS semantic (fact TEXT, vector TEXT);
  CREATE TABLE IF NOT EXISTS episodic (day TEXT, summary TEXT);
  CREATE TABLE IF NOT EXISTS procedural (rule TEXT);
`);

const Extracted = z.object({ facts: z.array(z.string()), rules: z.array(z.string()) });

// ---------------------------------------------------------------- write memories
async function remember(conversation: string) {
  const data = Extracted.parse(
    await askJson(
      "From this conversation, extract (1) stable facts about the user and (2) rules the user " +
        'gave about how the assistant should answer. Reply as JSON {"facts": ["..."], "rules": ["..."]}.\n\n' +
        conversation,
    ),
  );
  const vectors = data.facts.length ? await embed(data.facts) : [];
  data.facts.forEach((fact, i) => db.prepare("INSERT INTO semantic VALUES (?, ?)").run(fact, JSON.stringify(vectors[i])));
  data.rules.forEach((rule) => db.prepare("INSERT INTO procedural VALUES (?)").run(rule));
  const summary = (await ask("Summarize this conversation in one sentence:\n" + conversation)).trim();
  db.prepare("INSERT INTO episodic VALUES (?, ?)").run(new Date().toISOString().slice(0, 10), summary);
  console.log("stored facts:", data.facts, "\nstored rules:", data.rules, "\nstored episode:", summary);
}

// ---------------------------------------------------------------- read memories
async function recall(query: string, k = 3) {
  const [qv] = await embed([query]);
  const facts = (db.prepare("SELECT fact, vector FROM semantic").all() as { fact: string; vector: string }[])
    .sort((a, b) => cosine(qv, JSON.parse(b.vector)) - cosine(qv, JSON.parse(a.vector)))
    .slice(0, k)
    .map((r) => r.fact);
  const episodes = (db.prepare("SELECT summary FROM episodic ORDER BY rowid DESC LIMIT 2").all() as { summary: string }[]).map((r) => r.summary);
  const rules = (db.prepare("SELECT rule FROM procedural").all() as { rule: string }[]).map((r) => r.rule);
  return { facts, episodes, rules };
}

async function answerWithMemory(question: string): Promise<string> {
  const memory = await recall(question);
  console.log("recalled:", JSON.stringify(memory, null, 2));
  const system =
    "You are a helpful cooking assistant.\n" +
    `What you know about the user: ${JSON.stringify(memory.facts)}\n` +
    `Past sessions: ${JSON.stringify(memory.episodes)}\n` +
    `Rules you must follow: ${JSON.stringify(memory.rules)}`;
  return ask(question, system);
}

const step = process.argv[2] ?? "session1";
if (step === "session1") {
  await remember(
    "User: Hi, I'm Sam. I'm vegetarian and I'm allergic to peanuts.\n" +
      "Assistant: Nice to meet you, Sam!\n" +
      "User: I live in Lyon and I usually cook for two people.\n" +
      "User: Please always keep your answers short, at most 3 bullet points.\n" +
      "Assistant: Got it.",
  );
} else if (step === "session2") {
  console.log("A:", await answerWithMemory("Suggest a quick dinner for tonight."));
} else if (step === "reset") {
  db.exec("DELETE FROM semantic; DELETE FROM episodic; DELETE FROM procedural;");
  console.log("memory cleared");
}
