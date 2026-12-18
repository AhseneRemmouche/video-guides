import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

import { getLogger } from "../common/logger.js";
import { CustomError } from "../common/customError.js";
import type { VideoMetadata } from "../utils/videoExtractor.js";
import { buildPrompt, parseJson, validateOutput, type Insights } from "./seoEngine.js";

// Claude + Gemini twin of seoEngine.ts: same prompt and JSON checks, no OpenAI account needed.
const CLAUDE_MODEL = process.env.CLAUDE_MODEL ?? "claude-haiku-5-5";
const GEMINI_MODEL = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";
const SYSTEM_PROMPT = "Return ONLY valid JSON. No extra text";
const logger = getLogger("seoEngineClaude");

export class SEOEngineClaude {
  provider: "claude" | "gemini";
  claude?: Anthropic;
  gemini?: GoogleGenAI;

  constructor(apiKey?: string, provider = process.env.LLM_PROVIDER ?? "claude") {
    this.provider = provider === "gemini" ? "gemini" : "claude";
    const keyName = this.provider === "gemini" ? "GOOGLE_API_KEY" : "ANTHROPIC_API_KEY";
    const key = apiKey || process.env[keyName];
    if (!key) throw new CustomError(`${keyName} not found`);
    if (this.provider === "gemini") this.gemini = new GoogleGenAI({ apiKey: key });
    else this.claude = new Anthropic({ apiKey: key });
    logger.info(`${this.provider} client connected`);
  }

  private async askModel(prompt: string): Promise<string> {
    if (this.gemini) {
      const response = await this.gemini.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: { systemInstruction: SYSTEM_PROMPT, responseMimeType: "application/json" },
      });
      return response.text ?? "";
    }
    const response = await this.claude!.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 4000, // 35 tags + timestamps + flaws need room; a small limit cuts the JSON
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
    });
    const block = response.content.find((b) => b.type === "text");
    return block && block.type === "text" ? block.text : "";
  }

  async generate(metadata: VideoMetadata): Promise<Insights> {
    try {
      logger.info("Starting SEO Insights Generation..");
      const raw = (await this.askModel(buildPrompt(metadata))).trim();
      const data = parseJson(raw);
      validateOutput(data);
      return data;
    } catch (e) {
      logger.error(`Unexpected Error at SEO Insights Generation : ${e}`);
      throw new CustomError("Unexpected Error at SEO Insights Generation", e);
    }
  }
}
