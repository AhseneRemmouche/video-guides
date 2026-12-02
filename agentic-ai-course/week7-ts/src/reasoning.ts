// Topic 1: Chain-of-Thought, ReAct and systematic prompt refinement.
// Run: npm run reasoning
import { z } from "zod";
import { ask, chat, type Msg } from "./llm.js";

const SALES: Record<string, { units: number; price: number; returns: number }> = {
  north: { units: 1200, price: 25, returns: 60 },
  south: { units: 900, price: 30, returns: 18 },
  west: { units: 1500, price: 20, returns: 150 },
};

const QUESTION =
  "Which region earned the most net revenue? Net revenue = (units - returns) x price. " +
  "Data: north 1200 units, 60 returns, $25; south 900 units, 18 returns, $30; west 1500 units, 150 returns, $20.";

// ---------------------------------------------------------------- 1. Chain-of-Thought
async function chainOfThoughtDemo() {
  const direct = await ask(QUESTION + "\nAnswer with the region name only.");
  const cot = await ask(
    QUESTION + "\nThink step by step. For each region, write the calculation on its own line." +
      " Then write the final line as: ANSWER: <region>",
  );
  console.log("=== Direct answer ===\n", direct.trim());
  console.log("\n=== Chain-of-Thought answer ===\n", cot.trim());
  const net = (r: string) => (SALES[r].units - SALES[r].returns) * SALES[r].price;
  const best = Object.keys(SALES).reduce((a, b) => (net(a) >= net(b) ? a : b));
  console.log(`\n(check in code: the correct region is ${best})`);
}

// ---------------------------------------------------------------- 2. ReAct
const TOOLS: Record<string, (input: string) => string> = {
  lookup_sales: (region) => {
    const data = SALES[region.trim().toLowerCase()];
    return data ? JSON.stringify(data) : `No data for region '${region}'.`;
  },
  calculate: (expression) => {
    // Only digits, spaces and + - * / ( ) . so Function() cannot run other code.
    if (!/^[\d\s+\-*/().]+$/.test(expression)) return "Error: only arithmetic is allowed.";
    return String(Function(`"use strict"; return (${expression});`)());
  },
};

const REACT_SYSTEM = `You answer questions by reasoning and acting in a loop.
Each turn, write exactly these two lines and then STOP:
Thought: <what you need to do next>
Action: <tool>[<input>]

Tools:
- lookup_sales[region]  returns units, price and returns for north, south or west
- calculate[expression] evaluates arithmetic such as (1200-60)*25

After you write an Action, I will reply with "Observation: <result>".
When you know the answer, write:
Thought: I have the answer.
Final Answer: <answer>`;

async function react(question: string, maxSteps = 12): Promise<string> {
  const messages: Msg[] = [
    { role: "system", content: REACT_SYSTEM },
    { role: "user", content: question },
  ];
  for (let step = 1; step <= maxSteps; step++) {
    const reply = await chat(messages, { stop: ["Observation:"] });
    console.log(`--- step ${step} ---\n${reply.trim()}`);
    messages.push({ role: "assistant", content: reply });
    if (reply.includes("Final Answer:")) return reply.split("Final Answer:").pop()!.trim();
    const match = reply.match(/Action:\s*(\w+)\[(.*?)\]/);
    let observation: string;
    if (!match) observation = "Use the format Action: tool[input].";
    else {
      const tool = TOOLS[match[1]];
      observation = tool ? tool(match[2]) : `Unknown tool '${match[1]}'.`;
    }
    console.log(`Observation: ${observation}`);
    messages.push({ role: "user", content: `Observation: ${observation}` });
  }
  return "Stopped: too many steps.";
}

// ---------------------------------------------------------------- 3. Prompt refinement
const DietReport = z.object({
  dish: z.string(),
  calories_estimate: z.number().int(),
  vegetarian: z.boolean(),
  allergens: z.array(z.string()),
  swap_suggestion: z.string(),
});

const RECIPE = "Pancakes: 2 eggs, 200 g wheat flour, 300 ml milk, 1 tbsp butter, maple syrup.";

// Each version changes ONE component (role, task, context, examples, output format).
const PROMPTS: Record<string, string> = {
  "v1 bare task": "Analyze this recipe: {recipe}",
  "v2 + role": "You are a registered dietitian. Analyze this recipe: {recipe}",
  "v3 + output format":
    "You are a registered dietitian. Analyze this recipe and reply ONLY with JSON " +
    "with keys dish, calories_estimate, vegetarian, allergens, swap_suggestion.\nRecipe: {recipe}",
  "v4 + context + example":
    "You are a registered dietitian advising a client who is allergic to gluten.\n" +
    "Analyze the recipe and reply ONLY with JSON in exactly this shape:\n" +
    '{"dish": "Omelette", "calories_estimate": 320, "vegetarian": true, ' +
    '"allergens": ["eggs", "milk"], "swap_suggestion": "Use olive oil instead of butter"}\n' +
    "allergens lists every common allergen present (gluten, eggs, milk, nuts, soy...). " +
    "calories_estimate is a whole number for the full recipe. " +
    "swap_suggestion must address the gluten allergy of the client.\nRecipe: {recipe}",
};

async function refinementDemo() {
  for (const [name, template] of Object.entries(PROMPTS)) {
    const reply = await ask(template.replace("{recipe}", RECIPE));
    let verdict = "INVALID (not the JSON shape we need)";
    try {
      const cleaned = reply.trim().replace(/^```(json)?|```$/g, "");
      const report = DietReport.parse(JSON.parse(cleaned));
      const names = report.allergens.join(" ").toLowerCase();
      verdict = `VALID  gluten flagged=${names.includes("gluten") || names.includes("wheat")}`;
    } catch {
      /* stays INVALID */
    }
    console.log(`\n=== ${name} -> ${verdict}\n${reply.trim().slice(0, 300)}`);
  }
}

console.log("\n########## 1. Chain-of-Thought ##########");
await chainOfThoughtDemo();
console.log("\n########## 2. ReAct ##########");
console.log("\nFINAL:", await react("Which region has the highest net revenue, (units - returns) x price?"));
console.log("\n########## 3. Prompt refinement ##########");
await refinementDemo();
