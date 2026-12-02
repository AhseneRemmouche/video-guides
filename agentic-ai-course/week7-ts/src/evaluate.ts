// Topic 6: evaluating an agent at three levels: response, step, trajectory (+ system metrics).
// Run: npm run evaluate
import type OpenAI from "openai";
import { MODEL, askJson, client, type Msg } from "./llm.js";

// ---------------------------------------------------------------- the agent under test
const STOCK: Record<string, number> = { laptop: 4, chair: 0, desk: 7 };
const PRICES: Record<string, number> = { laptop: 1200, chair: 120, desk: 300 };

const TOOL_FUNCS: Record<string, (item: string) => string> = {
  check_stock: (item) => JSON.stringify({ item, in_stock: STOCK[item.toLowerCase()] ?? 0 }),
  get_price: (item) => {
    const price = PRICES[item.toLowerCase()];
    return JSON.stringify(price ? { item, price } : { error: "unknown item" });
  },
};

const TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  ["check_stock", "How many units of an item are in stock."],
  ["get_price", "The price of one unit of an item, in euros."],
].map(([name, description]) => ({
  type: "function",
  function: {
    name, description,
    parameters: { type: "object", properties: { item: { type: "string" } }, required: ["item"] },
  },
}));

type Step = { tool: string; args: Record<string, unknown> | null; result: string };
type Run = { answer: string; steps: Step[]; llmCalls: number; seconds: number };

async function runAgent(question: string, maxTurns = 6): Promise<Run> {
  const messages: Msg[] = [
    { role: "system", content: "You are a shop assistant. Use the tools to look up facts." },
    { role: "user", content: question },
  ];
  const steps: Step[] = [];
  const start = performance.now();
  let llmCalls = 0;
  const seconds = () => Math.round((performance.now() - start) / 100) / 10;
  for (let turn = 0; turn < maxTurns; turn++) {
    llmCalls++;
    const res = await client.chat.completions.create({ model: MODEL, messages, tools: TOOLS, temperature: 0 });
    const msg = res.choices[0].message;
    if (!msg.tool_calls?.length) return { answer: msg.content ?? "", steps, llmCalls, seconds: seconds() };
    messages.push(msg);
    for (const tc of msg.tool_calls) {
      if (tc.type !== "function") continue;
      let args: Record<string, unknown> | null = null;
      try { args = JSON.parse(tc.function.arguments); } catch { /* invalid JSON */ }
      const fn = tc.function.name in TOOL_FUNCS ? TOOL_FUNCS[tc.function.name] : undefined;
      // Run the tool with the one argument it accepts. Extra or missing arguments
      // do not crash the harness; evalSteps() marks such calls as bad steps.
      const result = fn && args && typeof args.item === "string" ? fn(args.item) : "invalid call";
      steps.push({ tool: tc.function.name, args, result });
      messages.push({ role: "tool", tool_call_id: tc.id, content: result });
    }
  }
  return { answer: "(ran out of turns)", steps, llmCalls, seconds: seconds() };
}

// ---------------------------------------------------------------- the test set
const CASES = [
  { question: "Is the laptop in stock?", mustContain: ["4"], expectedTools: ["check_stock"] },
  { question: "How much do 2 desks cost in total?", mustContain: ["600"], expectedTools: ["get_price"] },
  { question: "Can I buy a chair today, and what does it cost?", mustContain: ["120"], expectedTools: ["check_stock", "get_price"] },
];
type Case = (typeof CASES)[number];

// ---------------------------------------------------------------- the three levels
async function evalResponse(c: Case, answer: string) {
  const rulePass = c.mustContain.every((w) => answer.includes(w));
  const judge = await askJson<{ pass?: boolean; reason?: string }>(
    `Question: ${c.question}\nAgent answer: ${answer}\nThe correct answer must mention: ${JSON.stringify(c.mustContain)}.\n` +
      'Is the agent answer correct and helpful? Reply as JSON {"pass": true or false, "reason": "..."}',
  );
  return { rulePass, judgePass: Boolean(judge.pass), judgeReason: judge.reason };
}

function evalSteps(steps: Step[]): number {
  if (!steps.length) return 0;
  const good = steps.filter(
    (s) => s.tool in TOOL_FUNCS && s.args !== null && Object.keys(s.args).join() === "item" && typeof s.args.item === "string",
  );
  return good.length / steps.length;
}

function evalTrajectory(c: Case, steps: Step[]) {
  const used = steps.map((s) => s.tool);
  return {
    exactMatch: JSON.stringify(used) === JSON.stringify(c.expectedTools), // same tools, same order
    coversExpected: c.expectedTools.every((t) => used.includes(t)),       // every needed tool used
    extraCalls: Math.max(0, used.length - c.expectedTools.length),         // wasted steps
    used,
  };
}

let responsePass = 0, trajectoryPass = 0;
for (const c of CASES) {
  const run = await runAgent(c.question);
  const response = await evalResponse(c, run.answer);
  const trajectory = evalTrajectory(c, run.steps);
  if (response.rulePass && response.judgePass) responsePass++;
  if (trajectory.coversExpected) trajectoryPass++;
  console.log(`\nQ: ${c.question}\nA: ${run.answer.trim().slice(0, 200)}`);
  console.log("  response:  ", JSON.stringify(response));
  console.log(`  step score: ${Math.round(evalSteps(run.steps) * 100)}%`);
  console.log("  trajectory:", JSON.stringify(trajectory));
  console.log(`  system:     ${run.llmCalls} model calls, ${run.seconds} s`);
}
console.log(`\nSUMMARY  response pass ${responsePass}/${CASES.length}   trajectory pass ${trajectoryPass}/${CASES.length}`);
