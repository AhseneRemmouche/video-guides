import OpenAI from "openai";

import { getLogger } from "../common/logger.js";
import { CustomError } from "../common/customError.js";
import type { VideoMetadata } from "../utils/videoExtractor.js";

export interface Insights {
  tags: string[];
  audience: string;
  timestamps: { time: string; description: string }[];
  flaws: { issue: string; why_it_hurts: string; fix: string }[];
}

const logger = getLogger("seoEngine");

export function buildPrompt(metadata: VideoMetadata): string {
  const { title, duration, platform } = metadata;
  const minutes = Math.floor(duration / 60);
  const numTimestamps = Math.min(15, Math.max(5, Math.floor(minutes / 2)));
  return `
You MUST respond with VALID JSON ONLY. No extra text.

The video:
Title: "${title}"
Platform: ${platform}
Duration: ${duration} seconds

Return JSON EXACTLY in this format:

{
"tags": ["tag1", ..., "tag35"],
"audience": "Short paragraph describing the target audience...",
"timestamps": [
    {"time": "00:00", "description": "Intro"},
    ...
],
"flaws": [
    {
    "issue": "Problem or flaw identified",
    "why_it_hurts": "Why this flaw reduces rank or performance",
    "fix": "Clear actionable improvement"
    },
    ...
]
}

Rules:
- EXACTLY **35** SEO tags.
- Generate **${numTimestamps} timestamps**.
- Generate **2-3 flaws** in the 'flaws' array.
- Everything MUST be in English.
`;
}

export function parseJson(raw: string): Insights {
  try {
    return JSON.parse(raw);
  } catch {
    try {
      return JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
    } catch (e) {
      throw new CustomError("Failed to parse JSON", e);
    }
  }
}

export function validateOutput(data: Insights): void {
  for (const key of ["tags", "audience", "timestamps", "flaws"] as const) {
    if (!(key in data)) {
      logger.error(`AI output missing for the ${key}`);
      throw new CustomError(`AI output missing for the ${key}`);
    }
  }
}

export class SEOEngine {
  client: OpenAI;

  constructor(apiKey = process.env.OPENAI_API_KEY) {
    if (!apiKey) throw new CustomError("OpenAI API Key not found");
    this.client = new OpenAI({ apiKey });
    logger.info("OpenAI client connected");
  }

  async generate(metadata: VideoMetadata): Promise<Insights> {
    try {
      logger.info("Starting SEO Insights Generation..");
      const response = await this.client.chat.completions.create({
        model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
        temperature: 0.4,
        messages: [
          { role: "system", content: "Return ONLY valid JSON. No extra text" },
          { role: "user", content: buildPrompt(metadata) },
        ],
      });
      const raw = (response.choices[0].message.content ?? "").trim();
      const data = parseJson(raw);
      validateOutput(data);
      return data;
    } catch (e) {
      logger.error(`Unexpected Error at SEO Insights Generation : ${e}`);
      throw new CustomError("Unexpected Error at SEO Insights Generation", e);
    }
  }
}
