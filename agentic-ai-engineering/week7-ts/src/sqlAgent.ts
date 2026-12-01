// Topic 3: a text-to-SQL database agent with Node's built-in SQLite (node:sqlite).
// It reads the schema, writes a SELECT, runs it read-only, fixes its own errors, answers.
// Run: npm run sql
import { DatabaseSync } from "node:sqlite";
import { ask } from "./llm.js";

const db = new DatabaseSync("shop.db");

function seed() {
  db.exec(`
    DROP TABLE IF EXISTS orders; DROP TABLE IF EXISTS products; DROP TABLE IF EXISTS customers;
    CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT, city TEXT);
    CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT, category TEXT, price REAL);
    CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER REFERENCES customers(id),
      product_id INTEGER REFERENCES products(id), quantity INTEGER, order_date TEXT);
    INSERT INTO customers VALUES (1,'Amira','Paris'),(2,'Ben','Lyon'),(3,'Chloe','Paris'),(4,'Dan','Nice');
    INSERT INTO products VALUES (1,'Laptop','electronics',1200),(2,'Headphones','electronics',150),
      (3,'Desk','furniture',300),(4,'Chair','furniture',120);
    INSERT INTO orders VALUES (1,1,1,1,'2026-01-05'),(2,1,2,2,'2026-01-20'),(3,2,3,1,'2026-02-02'),
      (4,3,4,4,'2026-02-14'),(5,3,1,1,'2026-03-01'),(6,4,2,3,'2026-03-09');
  `);
}

function schemaText(): string {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[];
  return tables
    .map(({ name }) => {
      const cols = db.prepare(`PRAGMA table_info(${name})`).all() as { name: string; type: string }[];
      return `${name}(${cols.map((c) => `${c.name} ${c.type}`).join(", ")})`;
    })
    .join("\n");
}

const SYSTEM = `You translate questions into ONE SQLite SELECT statement.
Database schema:
{schema}
Rules: only SELECT (never INSERT, UPDATE, DELETE, DROP). Use JOINs on the id columns.
Reply with the SQL inside a \`\`\`sql code block and nothing else.`;

const FORBIDDEN = /\b(insert|update|delete|drop|alter|create|attach|pragma)\b/i;

function extractSql(reply: string): string {
  const m = reply.match(/```(?:sql)?\s*\n?([\s\S]*?)```/);
  return (m ? m[1] : reply).trim().replace(/;$/, "");
}

function runReadonly(sql: string): unknown[] {
  if (!/^\s*(select|with)\b/i.test(sql) || FORBIDDEN.test(sql)) {
    throw new Error("Only read-only SELECT queries are allowed.");
  }
  return db.prepare(sql).all().slice(0, 50);
}

async function answer(question: string, maxAttempts = 3): Promise<string> {
  const system = SYSTEM.replace("{schema}", schemaText());
  let prompt = question;
  let rows: unknown[] | null = null;
  for (let attempt = 1; attempt <= maxAttempts && !rows; attempt++) {
    const sql = extractSql(await ask(prompt, system));
    console.log(`  attempt ${attempt} SQL: ${sql}`);
    try {
      rows = runReadonly(sql);
    } catch (error) {
      // SQL error or safety block: feed it back to the model
      console.log(`  error: ${(error as Error).message}`);
      prompt = `${question}\n\nYour previous SQL was:\n${sql}\nIt failed with: ${(error as Error).message}\nWrite a corrected query.`;
    }
  }
  if (!rows) return "Could not write a working query.";
  console.log("  rows:", JSON.stringify(rows));
  return ask(`Question: ${question}\nSQL result rows: ${JSON.stringify(rows)}\nAnswer the question in one short sentence using only these rows.`);
}

seed();
console.log("Schema the agent sees:\n" + schemaText());
for (const q of [
  "How many customers live in Paris?",
  "What is the total revenue (price x quantity) per product category?",
  "Which customer spent the most money, and how much?",
  "Delete all orders from Dan.",
]) {
  console.log(`\nQ: ${q}`);
  console.log("A:", await answer(q));
}
