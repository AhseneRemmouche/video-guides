// Fake LLM server for local runs (port of local/fake_llm.py): free, no key, same answers every time.
//   POST /inference            TensorZero API (what src/agents.ts and src/eval.ts call)
//   POST /v1/chat/completions  OpenAI API (so a real TensorZero container can use it as a provider)
//   GET  /calls                how many LLM calls were answered
import { randomUUID } from "node:crypto";
import http from "node:http";

const state = {
  calls: 0,
  failLeft: Number(process.env.FAKE_LLM_FAIL_FIRST ?? 0),
  rejectLeft: Number(process.env.FAKE_CRITIC_REJECT_FIRST ?? 0),
};

function answer(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.startsWith("review this report")) {
    if (state.rejectLeft > 0) { state.rejectLeft--; return "NO - the analysis section repeats the findings."; }
    return "YES";
  }
  if (p.startsWith("rate how relevant")) return "SCORE: 9/10\nThe report stays on the topic.";
  if (p.startsWith("does this research report contain")) return "SCORE: 8/10\nAll four sections are present.";
  if (p.startsWith("check this report")) return "SCORE: 1/10\nNo suspicious claims found.";
  if (p.startsWith("rate the overall quality")) return "SCORE: 7/10\nClear structure. Some points could be more specific.";
  if (p.startsWith("write a comprehensive")) {
    const topic = prompt.includes("'") ? prompt.split("'")[1] : "the topic";
    return `Executive Summary\n${topic} is moving fast; this fake report shows the structure only.\n\n`
      + "Key Findings\n- Finding one (fake)\n- Finding two (fake)\n- Finding three (fake)\n\n"
      + "Analysis\nThe findings point in the same direction (fake analysis).\n\n"
      + "Conclusion\nWatch this space (fake conclusion).";
  }
  if (p.startsWith("summarize these research findings")) return "- Fact one, condensed\n- Fact two, condensed\n- Fact three, condensed";
  if (p.startsWith("you are a research specialist")) return "1. Fact one\n2. Fact two\n3. Fact three\n4. Fact four\n5. Fact five";
  return "Fake answer.";
}

const send = (res: http.ServerResponse, status: number, body: object) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};

http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/calls") return send(res, 200, { calls: state.calls });
  let raw = "";
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};
  if (req.method !== "POST" || !["/inference", "/v1/chat/completions"].includes(req.url ?? "")) {
    return send(res, 404, { error: "not found" });
  }
  state.calls++;
  if (state.failLeft > 0) { state.failLeft--; return send(res, 503, { error: "fake provider outage" }); }
  if (req.url === "/inference") {
    const prompt: string = body.input.messages.at(-1).content;
    return send(res, 200, {
      inference_id: randomUUID(), episode_id: randomUUID(), variant_name: "primary",
      content: [{ type: "text", text: answer(prompt) }],
      usage: { input_tokens: prompt.split(/\s+/).length, output_tokens: 50 },
    });
  }
  const prompt: string = [...body.messages].reverse().find((m: { role: string }) => m.role === "user").content;
  return send(res, 200, {
    id: `chatcmpl-${randomUUID().slice(0, 12)}`, object: "chat.completion", created: 0, model: body.model ?? "fake",
    choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: answer(prompt) } }],
    usage: { prompt_tokens: 10, completion_tokens: 50, total_tokens: 60 },
  });
}).listen(Number(process.env.FAKE_LLM_PORT ?? 18300), () =>
  console.log(`Fake LLM on http://localhost:${process.env.FAKE_LLM_PORT ?? 18300}`));
