// Run the TypeScript port end to end with the fake model: no key, no network, no cost.
// npm run test:fake
import fs from "node:fs";
import { ResumeAnalysisAgent, type Upload } from "../server/agent.js";
import { makeFakeChat } from "../server/fakeLlm.js";
import { createApp } from "../server/app.js";

const sample = (name: string): Upload => ({ name, bytes: new Uint8Array(fs.readFileSync(`samples/${name}`)) });

// 1. The agent directly, with sample PDFs
const agent = new ResumeAnalysisAgent(makeFakeChat());
const r1 = await agent.analyze(sample("resume_data_engineer.pdf"), sample("jd_ml_engineer.pdf"));
console.log("--- agent, data engineer resume vs ML engineer JD (PDF)");
console.log(JSON.stringify(r1));

// 2. A fenced reply (```json ... ```) is accepted too
const r2 = await new ResumeAnalysisAgent(makeFakeChat(true)).analyze(sample("jd_ml_engineer.txt"), sample("jd_ml_engineer.txt"));
console.log("--- agent, fenced replies, JD as resume (TXT):", r2.overall_score, r2.selected);

// 3. The HTTP API, exactly as the React page calls it
const app = createApp({ label: "Fake model", keyName: "none", makeChat: () => makeFakeChat() });
const form = new FormData();
form.append("apiKey", "");
form.append("resume", new File([fs.readFileSync("samples/resume_data_engineer.pdf")], "resume_data_engineer.pdf"));
form.append("jd", new File([fs.readFileSync("samples/jd_ml_engineer.pdf")], "jd_ml_engineer.pdf"));
const res = await app.request("/api/analyze", { method: "POST", body: form });
console.log("--- POST /api/analyze:", res.status, JSON.stringify(await res.json()).slice(0, 80) + "...");

// 4. Missing upload and missing key are refused with a clear message
const noFile = new FormData();
noFile.append("apiKey", "x");
const res2 = await app.request("/api/analyze", { method: "POST", body: noFile });
console.log("--- POST without files:", res2.status, JSON.stringify(await res2.json()));
delete process.env.OPENAI_API_KEY;
const openaiApp = createApp({ label: "OpenAI", keyName: "OPENAI_API_KEY", makeChat: () => makeFakeChat() });
const res3 = await openaiApp.request("/api/analyze", { method: "POST", body: new FormData() });
console.log("--- POST without a key:", res3.status, JSON.stringify(await res3.json()));
