// Same checks as the Python fake-model test, plus the API route and the scoring. No key, no network.
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { createApp } from "../server/app.js";
import { QuestionGenerator } from "../server/questionGenerator.js";
import { evaluateQuiz, resultsToCsv, scorePercentage, type Question } from "../shared/quiz.js";

const MCQ = '{"question": "What is the capital of France?", "options": ["London", "Berlin", "Paris", "Madrid"], "correct_answer": "Paris"}';
const BLANK = '{"question": "The capital of France is _____.", "answer": "Paris"}';
const fake = (...replies: string[]) => new QuestionGenerator(new FakeListChatModel({ responses: replies }));
const first = (e: unknown) => String(e instanceof Error ? e.message : e).split(" | ")[0];

console.log("1. valid MCQ reply");
let q = await fake(MCQ).generateMcq("geography", "easy");
console.log("  ", q.question, q.options, "->", q.correct_answer);

console.log("2. valid fill-in-the-blank reply");
const b = await fake(BLANK).generateFillBlank("geography", "easy");
console.log("  ", b.question, "->", b.answer);

console.log("3. first reply is not JSON, second is: the retry loop recovers");
q = await fake("Sure! Here is a question about France.", MCQ).generateMcq("geography");
console.log("   recovered:", q.question);

console.log("4. three bad replies in a row (MAX_RETRIES = 3)");
await fake("no json", "still no json", "nope").generateMcq("geography").catch((e) => console.log("   CustomError:", first(e)));

console.log("5. the model returns 3 options: the structure check rejects it");
await fake('{"question": "Pick one", "options": ["a", "b", "c"], "correct_answer": "a"}').generateMcq("geography")
  .catch((e) => console.log("   CustomError:", first(e)));

console.log("6. question sent as an object with a description: unwrapped");
q = await fake('{"question": {"description": "Which ocean is largest?"}, "options": ["Pacific", "Atlantic", "Indian", "Arctic"], "correct_answer": "Pacific"}').generateMcq("geography");
console.log("   question:", JSON.stringify(q.question));

console.log("7. POST /api/quiz with a fake model, then score the right answers");
const app = createApp(() => fake(MCQ, MCQ));
const res = await app.request("/api/quiz", {
  method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ topic: "geography", questionType: "Multiple Choice", difficulty: "Easy", numQuestions: 2 }),
});
const { questions } = (await res.json()) as { questions: Question[] };
console.log("   status", res.status, "| questions:", questions.length);
const results = evaluateQuiz(questions, ["Paris", "London"]);
console.log("   picked Paris + London -> score", scorePercentage(results));
console.log("   CSV first line:", resultsToCsv(results).split("\n")[0]);
