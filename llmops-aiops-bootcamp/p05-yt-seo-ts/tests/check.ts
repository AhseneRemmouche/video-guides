// Offline checks for the TypeScript port: no network, no API key, no paid calls.
// Run: npm run check
import fs from "node:fs";
import type { AddressInfo } from "node:net";

import { extractVideoId, getVideoMetadata } from "../src/utils/videoExtractor.js";
import { SEOEngine, buildPrompt } from "../src/core/seoEngine.js";
import { SEOEngineClaude } from "../src/core/seoEngineClaude.js";
import { CustomError } from "../src/common/customError.js";
import { server, deps } from "../src/server.js";

const FIXTURE = fs.readFileSync(new URL("./fixtures/watch_page.html", import.meta.url), "utf8");
const FAKE_JSON = {
  tags: Array.from({ length: 35 }, (_, i) => `tag${i + 1}`),
  audience: "Beginners who want to learn Docker quickly.",
  timestamps: [{ time: "00:00", description: "Intro" }],
  flaws: [{ issue: "Short title", why_it_hurts: "Few keywords", fix: "Add 'tutorial'" }],
};
const FAKE_REPLY = "Here you go:\n" + JSON.stringify(FAKE_JSON) + "\nThanks";
for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY"]) delete process.env[k];

let passed = 0, total = 0;
function check(name: string, ok: boolean, detail = "") {
  total++; if (ok) passed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
}

// 1. Video IDs
for (const url of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ?t=42",
                   "https://www.youtube.com/shorts/dQw4w9WgXcQ"]) {
  check(`extractVideoId ${url}`, extractVideoId(url) === "dQw4w9WgXcQ");
}
try { extractVideoId("https://example.com/watch"); check("invalid URL throws", false); }
catch (e) { check("invalid URL throws CustomError", e instanceof CustomError); }

// 2. Metadata from a saved page (fetch replaced by a fake)
const realFetch = globalThis.fetch;
globalThis.fetch = (async () => new Response(FIXTURE, { status: 200 })) as typeof fetch;
const meta = await getVideoMetadata("https://youtu.be/dQw4w9WgXcQ");
check("metadata", meta.title === "Learn Docker in 12 Minutes" && meta.duration === 725 && meta.views === 1534022,
      `${meta.title}, ${meta.duration} s, ${meta.author}`);
globalThis.fetch = realFetch;

// 3. Prompt contains the real values
const prompt = buildPrompt(meta);
check("prompt has the title and 6 timestamps", prompt.includes('Title: "Learn Docker in 12 Minutes"') && prompt.includes("**6 timestamps**"));

// 4. OpenAI engine with a fake client
const captured: any = {};
const openai = new SEOEngine("test-key-not-real");
(openai as any).client = { chat: { completions: { create: async (kw: any) => {
  Object.assign(captured, kw); return { choices: [{ message: { content: FAKE_REPLY } }] }; } } } };
const d1 = await openai.generate(meta);
check("openai: model gpt-4o-mini, JSON parsed", captured.model === "gpt-4o-mini" && d1.tags.length === 35);

// 5. Claude engine with a fake client (a thinking block first, then text)
const capC: any = {};
const claude = new SEOEngineClaude("test-key-not-real", "claude");
(claude as any).claude = { messages: { create: async (kw: any) => {
  Object.assign(capC, kw); return { content: [{ type: "thinking", thinking: "..." }, { type: "text", text: FAKE_REPLY }] }; } } };
const d2 = await claude.generate(meta);
check("claude: haiku, max_tokens >= 1000, no temperature", capC.model === "claude-haiku-5-5" && capC.max_tokens >= 1000 && !("temperature" in capC));
check("claude: JSON parsed", d2.audience.startsWith("Beginners"));

// 6. Gemini engine with a fake client
const capG: any = {};
const gemini = new SEOEngineClaude("test-key-not-real", "gemini");
(gemini as any).gemini = { models: { generateContent: async (kw: any) => { Object.assign(capG, kw); return { text: JSON.stringify(FAKE_JSON) }; } } };
const d3 = await gemini.generate(meta);
check("gemini: model and JSON mode", capG.model === "gemini-3.5-flash-lite" && capG.config.responseMimeType === "application/json" && d3.flaws.length === 1);

// 7. Missing keys rejected
(openai as any).client.chat.completions.create = async () => ({ choices: [{ message: { content: '{"tags": []}' } }] });
try { await openai.generate(meta); check("missing keys rejected", false); }
catch (e) { check("missing keys rejected", String(e).includes("AI output missing for the audience")); }

// 8. The HTTP server with fake jobs
deps.metadata = async () => meta;
deps.insights = async () => FAKE_JSON;
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const page = await fetch(base + "/");
check("GET / serves the page", page.status === 200 && (await page.text()).includes("AI YT SEO Insights Generator"));
const m = await (await fetch(base + "/api/metadata", { method: "POST", body: JSON.stringify({ url: "https://youtu.be/dQw4w9WgXcQ" }) })).json();
check("POST /api/metadata", m.title === meta.title);
const noKey = await fetch(base + "/api/insights", { method: "POST", body: JSON.stringify({ metadata: meta, provider: "claude" }) });
check("POST /api/insights without key -> 400", noKey.status === 400 && (await noKey.json()).error === "Add the API Key First");
const ok = await fetch(base + "/api/insights", { method: "POST", body: JSON.stringify({ metadata: meta, apiKey: "test-key-not-real", provider: "gemini" }) });
check("POST /api/insights with key -> insights", ok.status === 200 && (await ok.json()).tags.length === 35);
server.close();

console.log(`\n${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
