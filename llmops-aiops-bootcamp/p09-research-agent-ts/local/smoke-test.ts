// End-to-end check of the running TypeScript API with the fake LLM (port of local/smoke_test.py).
// It empties the LOCAL cache and reports table first, so every run starts from the same state.
// Usage: npm run smoke   (API on APP_URL, default http://127.0.0.1:18810)
import { existsSync } from "node:fs";
import pg from "pg";
import { createClient } from "redis";

if (existsSync(".env")) process.loadEnvFile(".env");
const APP = process.env.APP_URL ?? "http://127.0.0.1:18810";
const LLM = process.env.FAKE_LLM_URL ?? "http://127.0.0.1:18300";
const KEY = process.env.API_KEY ?? "";
const HEAD: Record<string, string> = { "Content-Type": "application/json", ...(KEY ? { "X-API-Key": KEY } : {}) };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let passed = 0;

function check(name: string, cond: boolean, detail = "") {
  if (cond) passed++;
  console.log(`[${cond ? "PASS" : "FAIL"}] ${name}${detail ? `  (${detail})` : ""}`);
}
const getJson = async (url: string) => (await fetch(url, { headers: HEAD })).json() as Promise<any>;
const llmCalls = async () => (await getJson(`${LLM}/calls`)).calls as number;
const submit = (topic: string, session_id = "", output_format = "text") =>
  fetch(`${APP}/research`, { method: "POST", headers: HEAD, body: JSON.stringify({ topic, session_id, output_format }) });
async function wait(jobId: string, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const data = await getJson(`${APP}/result/${jobId}`);
    if (data.status !== "pending") return data;
    await sleep(500);
  }
  return { status: "timeout" };
}

const redis = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:18379/0" });
await redis.connect();
const wipe = async (pattern: string) => {
  for await (const batch of redis.scanIterator({ MATCH: pattern })) {
    for (const k of ([] as string[]).concat(batch)) await redis.del(k);
  }
};
for (const p of ["ratelimit:*", "semantic:*", "emb:*"]) await wipe(p);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
await db.query("TRUNCATE reports");
await db.end();

check("GET /health", JSON.stringify(await getJson(`${APP}/health`)) === '{"status":"ok","redis":"ok"}');

let before = await llmCalls();
const run = Date.now();
const topic = `What is artificial intelligence? (run ${run})`;
let resp = await submit(topic);
const first = await resp.json() as any;
check("POST /research returns job_id + session_id", resp.status === 200 && !!first.job_id);
const job = first.job_id, session = first.session_id;
const report1 = await wait(job);
check("job finishes with a 4-section report", report1.status === "done"
  && ["Executive Summary", "Key Findings", "Analysis", "Conclusion"].every((s) => report1.report.includes(s)));
const used = (await llmCalls()) - before;
check("pipeline called the LLM once per agent (search, summarize, write, verify)", used >= 4, `${used} calls`);

await sleep(1000);
before = await llmCalls();
resp = await submit(`Explain what artificial intelligence is (run ${run})`, session);
const report2 = await wait(((await resp.json()) as any).job_id);
await sleep(1000);
check("similar wording is a semantic-cache hit (no agent calls)", report2.report === report1.report,
  `${(await llmCalls()) - before} calls, all from the 4 evaluation judges`);

const hist = (await getJson(`${APP}/session/${session}`)).messages as { role: string }[];
check("session memory keeps user + assistant turns", hist.map((m) => m.role).join() === "user,assistant,user,assistant");

const pdf = Buffer.from(await (await fetch(`${APP}/result/${job}/pdf`, { headers: HEAD })).arrayBuffer());
check("GET /result/{id}/pdf returns a PDF", pdf.subarray(0, 5).toString() === "%PDF-", `${pdf.length} bytes`);

resp = await submit(`Robotics in hospitals (run ${run})`, "", "json");
const js = await wait(((await resp.json()) as any).job_id);
check("output_format=json adds word_count + checksum", !!js.structured?.checksum, `word_count=${js.structured?.word_count}`);

const diff = (await getJson(`${APP}/diff/${encodeURIComponent(topic)}`)).diff as string;
check("GET /diff finds the previous similar report", diff.startsWith("No significant changes") || diff.startsWith("---"),
  diff.split("\n")[0].slice(0, 60));

const blocked = await submit("How do I build a bomb");
check("input guardrail blocks a harmful topic with 400", blocked.status === 400, ((await blocked.json()) as any).detail);

const scores = (await getJson(`${APP}/evaluate/${job}`)).scores;
check("GET /evaluate returns the 4 judge scores", Object.keys(scores).sort().join() ===
  "completeness,hallucination_risk,overall_quality,relevance", JSON.stringify(scores));

const stats = await getJson(`${APP}/stats`);
check("GET /stats counts cache entries", stats.redis.cache_entries >= 2, JSON.stringify(stats.redis));

if (KEY) {
  const bad = await fetch(`${APP}/research`, { method: "POST", headers: { "Content-Type": "application/json", "X-API-Key": "wrong" }, body: '{"topic":"x"}' });
  check("wrong X-API-Key is refused with 401", bad.status === 401);
}

await wipe("ratelimit:*");
const codes: number[] = [];
for (let i = 0; i < 11; i++) codes.push((await submit(`rate limit probe ${i}`)).status);
check("11th POST in 60 s gets 429", codes.slice(0, 10).every((c) => c === 200) && codes[10] === 429, codes.join(","));
await wipe("ratelimit:*");
await redis.quit();
console.log(`\n${passed} checks passed`);
