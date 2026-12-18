import { test } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { createApp } from "../src/app.ts";
import { MusicLLM, makeLlm } from "../src/musicLlm.ts";

const GOOD = ["C4 D4 E4 G4", "C4-E4-G4 F4-A4-C5", "1.0 0.5 0.5 2.0", "A happy summary."];

async function post(responses: string[], body: object) {
  const app = createApp(async () => new MusicLLM(new FakeListChatModel({ responses })));
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/compose`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: res.status, data: (await res.json()) as Record<string, any> };
  } finally {
    server.close();
  }
}

test("compose returns audio, midi and the summary", async () => {
  const { status, data } = await post(GOOD, { prompt: "birthday tune", style: "Happy" });
  assert.equal(status, 200);
  assert.equal(data.composition, "A happy summary.");
  assert.equal(data.seconds, 5); // 4 melody notes + 6 chord notes, 0.5 s each
  assert.equal(Buffer.from(data.wav, "base64").toString("ascii", 0, 4), "RIFF");
  assert.equal(Buffer.from(data.midi, "base64").toString("ascii", 0, 4), "MThd");
});

test("no usable notes gives 422, not a crash", async () => {
  const { status, data } = await post(["Sure! Here is", "none", "none", "x"], { prompt: "anything" });
  assert.equal(status, 422);
  assert.match(data.error, /without any notes/);
});

test("missing description gives 400", async () => {
  const { status } = await post(GOOD, { prompt: "  " });
  assert.equal(status, 400);
});

test("provider switch", async () => {
  process.env.GROQ_API_KEY = "test-not-a-key";
  delete process.env.LLM_PROVIDER;
  assert.equal((await makeLlm()).constructor.name, "ChatGroq");
  process.env.LLM_PROVIDER = "claude";
  process.env.ANTHROPIC_API_KEY = "test-not-a-key";
  assert.equal((await makeLlm()).constructor.name, "ChatAnthropic");
});
