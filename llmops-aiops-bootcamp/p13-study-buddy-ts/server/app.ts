// The HTTP API. POST /api/quiz does what QuizManager.generate_questions does in Python.
import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import type { Question, QuestionType } from "../shared/quiz.js";
import { QuestionGenerator } from "./questionGenerator.js";

type QuizRequest = { topic: string; questionType: QuestionType; difficulty: string; numQuestions: number };

export function createApp(makeGenerator: () => QuestionGenerator = () => new QuestionGenerator()) {
  const app = new Hono();
  app.get("/api/health", (c) => c.json({ ok: true }));

  app.post("/api/quiz", async (c) => {
    const { topic, questionType, difficulty, numQuestions } = await c.req.json<QuizRequest>();
    const n = Math.min(Math.max(Number(numQuestions) || 1, 1), 10);   // 1 to 10, like the number input
    const generator = makeGenerator();
    const questions: Question[] = [];
    try {
      for (let i = 0; i < n; i++) {
        if (questionType === "Multiple Choice") {
          const q = await generator.generateMcq(topic, difficulty.toLowerCase());
          questions.push({ type: "MCQ", question: q.question, options: q.options, correct_answer: q.correct_answer });
        } else {
          const q = await generator.generateFillBlank(topic, difficulty.toLowerCase());
          questions.push({ type: "Fill in the blank", question: q.question, correct_answer: q.answer });
        }
      }
    } catch (e) {
      return c.json({ error: `Error generating question ${e instanceof Error ? e.message : String(e)}` }, 500);
    }
    return c.json({ questions });
  });

  // After "npm run build" the page is in web/dist: serve it from the same port (this is what the container does).
  app.use("/*", serveStatic({ root: "./web/dist" }));
  return app;
}
