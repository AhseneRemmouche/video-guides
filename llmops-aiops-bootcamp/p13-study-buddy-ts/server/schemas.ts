// The two Pydantic models as zod schemas. preprocess() does what the @validator on "question" does.
import { z } from "zod";

const cleanQuestion = z.preprocess((v) => {
  if (v !== null && typeof v === "object" && !Array.isArray(v)) {
    const d = (v as Record<string, unknown>).description;
    return d !== undefined ? String(d) : JSON.stringify(v);
  }
  return String(v);
}, z.string());

export const MCQQuestion = z.object({
  question: cleanQuestion,                // The question text
  options: z.array(z.string()),           // List of 4 options
  correct_answer: z.string(),             // The correct answer from the options
});

export const FillBlankQuestion = z.object({
  question: cleanQuestion,                // The question text with '___' for the blank
  answer: z.string(),                     // The correct word or phrase for the blank
});

export type MCQQuestion = z.infer<typeof MCQQuestion>;
export type FillBlankQuestion = z.infer<typeof FillBlankQuestion>;
