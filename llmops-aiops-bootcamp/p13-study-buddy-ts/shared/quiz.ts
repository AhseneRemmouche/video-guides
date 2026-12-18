// The QuizManager logic that needs no model: used by the server (questions) and the page (scoring, CSV).
export type QuestionType = "Multiple Choice" | "Fill in the Blank";

export type Question =
  | { type: "MCQ"; question: string; options: string[]; correct_answer: string }
  | { type: "Fill in the blank"; question: string; correct_answer: string };

export type Result = {
  question_number: number;
  question: string;
  question_type: Question["type"];
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  options: string[];
};

export function evaluateQuiz(questions: Question[], userAnswers: string[]): Result[] {
  return questions.map((q, i) => {
    const user = userAnswers[i] ?? "";
    const isCorrect = q.type === "MCQ"
      ? user === q.correct_answer
      : user.trim().toLowerCase() === q.correct_answer.trim().toLowerCase();
    return {
      question_number: i + 1, question: q.question, question_type: q.type, user_answer: user,
      correct_answer: q.correct_answer, is_correct: isCorrect, options: q.type === "MCQ" ? q.options : [],
    };
  });
}

export function scorePercentage(results: Result[]): number {
  return results.length ? (results.filter((r) => r.is_correct).length / results.length) * 100 : 0;
}

export function resultsToCsv(results: Result[]): string {
  const cols = ["question_number", "question", "question_type", "user_answer", "correct_answer", "is_correct", "options"] as const;
  const cell = (v: unknown) => {
    const s = Array.isArray(v) ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  return [cols.join(","), ...results.map((r) => cols.map((c) => cell(r[c])).join(","))].join("\n") + "\n";
}
