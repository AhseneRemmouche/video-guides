// Optional: one real call to Claude through the app's own code. Needs ANTHROPIC_API_KEY in .env.
//   LLM_PROVIDER=claude node --env-file=.env --import tsx tests/run_claude_real.ts
import { QuestionGenerator } from "../server/questionGenerator.js";
import { settings } from "../server/settings.js";

console.log("provider:", settings.LLM_PROVIDER, "| model:", settings.CLAUDE_MODEL);
const q = await new QuestionGenerator().generateMcq("Solar system", "easy");
console.log("MCQ:", q.question, "| options:", q.options, "| correct:", q.correct_answer);
