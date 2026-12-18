// No network: fetch is replaced for Groq, fake clients stand in for Claude and Gemini.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import sharp from "sharp";
import { cartoonFace } from "./makeFace.js";
import { processImage } from "../src/imageHandler.js";
import { CelebrityDetector, extractName } from "../src/celebrityDetector.js";
import { QAEngine } from "../src/qaEngine.js";
import * as claude from "../src/claude.js";
import { createApp } from "../src/server.js";

const ANSWER = `- **Full Name**: Ada Example
- **Profession**: Test pilot
- **Nationality**: Fictional
- **Famous For**: Being a test fixture
- **Top Achievements**:
  - First fake flight`;

type Call = { url: string; init: RequestInit };
const calls: Call[] = [];
const realFetch = globalThis.fetch;
function fakeGroq(status = 200) {
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).startsWith("http://127.0.0.1")) return realFetch(url, init); // our own test server
    calls.push({ url: String(url), init: init! });
    const body = JSON.parse(String(init!.body));
    const isVision = Array.isArray(body.messages[0].content);
    const content = isVision ? ANSWER : "Ada Example flew 1,000 fake hours.";
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status });
  }) as typeof fetch;
}
after(() => { globalThis.fetch = realFetch; });

const blank = () => sharp({ create: { width: 300, height: 300, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();

test("a face is found and boxed", async () => {
  const raw = await cartoonFace(400);
  const { bytes, faceBox } = await processImage(raw);
  assert.ok(faceBox && faceBox[2] > 200 && faceBox[3] > 200, `box ${faceBox}`);
  assert.notDeepEqual(bytes, raw);
  assert.equal(bytes[0], 0xff); assert.equal(bytes[1], 0xd8);   // a JPEG
});

test("no face: original bytes and null", async () => {
  const raw = await blank();
  const { bytes, faceBox } = await processImage(raw);
  assert.equal(faceBox, null);
  assert.equal(bytes, raw);
});

test("identify sends the image and parses the name", async () => {
  calls.length = 0; fakeGroq();
  process.env.GROQ_API_KEY = "test-key-not-real";
  const [info, name] = await new CelebrityDetector().identify(Buffer.from("img"));
  const body = JSON.parse(String(calls[0].init.body));
  assert.equal(calls[0].url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, "Bearer test-key-not-real");
  assert.equal(body.messages[0].content[1].image_url.url, "data:image/jpeg;base64," + Buffer.from("img").toString("base64"));
  assert.equal(body.model, "qwen/qwen3.8-27b");
  assert.equal(name, "Ada Example"); assert.equal(info, ANSWER);
});

test("errors give the course's fallbacks", async () => {
  fakeGroq(404);
  assert.deepEqual(await new CelebrityDetector().identify(Buffer.from("x")), ["Unknown", ""]);
  assert.equal(await new QAEngine().askAboutCelebrity("A", "B"), "Sorry I couldn't find the answer");
  assert.equal(extractName("Unknown"), "Unknown");
  assert.equal(extractName("- **Full Name**: Jean: The Second"), "Jean");
});

let server: Server; let base = "";
before(async () => {
  server = createApp(new CelebrityDetector(), new QAEngine()).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
after(() => server.close());

test("upload, then ask a question (Express routes)", async () => {
  calls.length = 0; fakeGroq();
  const form = new FormData();
  form.append("image", new Blob([new Uint8Array(await cartoonFace())], { type: "image/jpeg" }), "face.jpg");
  const html = await (await fetch(base, { method: "POST", body: form })).text();
  assert.match(html, /Ada Example/);
  assert.match(html, /name="player_name" value=" Ada Example"/);
  const img = html.split('name="result_img_data" value="')[1].split('"')[0];
  assert.ok(img.length > 1000);
  const r2 = await fetch(base, {
    method: "POST",
    body: new URLSearchParams({ question: "Hours?", player_name: " Ada Example", player_info: ANSWER, result_img_data: img + "A".repeat(700_000) }),
  });
  assert.equal(r2.status, 200);                              // 25 MB urlencoded limit, not express's 100 kB
  assert.match(await r2.text(), /Ada Example flew 1,000 fake hours\./);
  assert.equal(calls.length, 2);
});

test("Claude and Gemini twins (fake clients)", async () => {
  process.env.LLM_PROVIDER = "claude";
  let sent: any;
  const anthropic = { messages: { create: async (p: any) => { sent = p; return { content: [{ type: "text", text: ANSWER }] }; } } } as any;
  const [, name] = await new claude.CelebrityDetector({ anthropic }).identify(Buffer.from("img"));
  assert.equal(name, "Ada Example");
  assert.equal(sent.model, "claude-haiku-5-5"); assert.equal(sent.temperature, undefined);
  assert.equal(sent.messages[0].content[0].type, "image");
  process.env.LLM_PROVIDER = "gemini";
  const gemini = { models: { generateContent: async (p: any) => { sent = p; return { text: "About 1,000 hours." }; } } } as any;
  assert.equal(await new claude.QAEngine({ gemini }).askAboutCelebrity("Ada", "Hours?"), "About 1,000 hours.");
  assert.equal(sent.model, "gemini-3.5-flash-lite");
  delete process.env.LLM_PROVIDER;
});
