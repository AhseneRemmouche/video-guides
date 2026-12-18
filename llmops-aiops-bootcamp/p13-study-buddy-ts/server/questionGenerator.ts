// src/generator/question_generator.py in TypeScript: format the prompt, call the model, parse, retry.
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { JsonOutputParser } from "@langchain/core/output_parsers";
import type { PromptTemplate } from "@langchain/core/prompts";
import type { z } from "zod";
import { CustomError } from "./customError.js";
import { getLlm } from "./llm.js";
import { getLogger } from "./logger.js";
import { FillBlankQuestion, MCQQuestion } from "./schemas.js";
import { settings } from "./settings.js";
import { fillBlankPromptTemplate, mcqPromptTemplate } from "./templates.js";

export class QuestionGenerator {
  private logger = getLogger("QuestionGenerator");
  private parser = new JsonOutputParser();

  constructor(private llm: BaseChatModel = getLlm()) {}

  private async retryAndParse<S extends z.ZodTypeAny>(prompt: PromptTemplate, schema: S, topic: string, difficulty: string): Promise<z.infer<S>> {
    for (let attempt = 0; attempt < settings.MAX_RETRIES; attempt++) {
      try {
        this.logger.info(`Generating question for topic ${topic} with difficulty ${difficulty}`);
        const response = await this.llm.invoke(await prompt.format({ topic, difficulty }));
        const text = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
        const parsed = schema.parse(await this.parser.parse(text)); // JSON first, then the schema
        this.logger.info("Sucesfully parsed the question");
        return parsed;
      } catch (e) {
        this.logger.error(`Error coming : ${String(e)}`);
        if (attempt === settings.MAX_RETRIES - 1) {
          throw new CustomError(`Generation failed after ${settings.MAX_RETRIES} attempts`, e);
        }
      }
    }
    throw new CustomError("MAX_RETRIES must be at least 1");
  }

  async generateMcq(topic: string, difficulty = "medium"): Promise<MCQQuestion> {
    try {
      const question = await this.retryAndParse(mcqPromptTemplate, MCQQuestion, topic, difficulty);
      if (question.options.length !== 4 || !question.options.includes(question.correct_answer)) {
        throw new Error("Invalid MCQ Structure");
      }
      this.logger.info("Generated a valid MCQ Question");
      return question;
    } catch (e) {
      this.logger.error(`Failed to generate MCQ : ${String(e)}`);
      throw new CustomError("MCQ generation failed", e);
    }
  }

  async generateFillBlank(topic: string, difficulty = "medium"): Promise<FillBlankQuestion> {
    try {
      const question = await this.retryAndParse(fillBlankPromptTemplate, FillBlankQuestion, topic, difficulty);
      if (!question.question.includes("___")) throw new Error("Fill in blanks should contain '___'");
      this.logger.info("Generated a valid Fill in Blanks Question");
      return question;
    } catch (e) {
      this.logger.error(`Failed to generate fillups : ${String(e)}`);
      throw new CustomError("Fill in blanks generation failed", e);
    }
  }
}
