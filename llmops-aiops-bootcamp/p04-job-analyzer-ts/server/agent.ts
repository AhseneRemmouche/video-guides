// Port of src/core/agents.py. The model call is passed in as a function (Chat), so the same
// agent works with OpenAI (llm.ts), Claude or Gemini (llm_claude.ts) and a fake (fakeLlm.ts).
import { extractText as pdfText, getDocumentProxy } from "unpdf";
import { getLogger } from "./logger.js";
import { CustomError } from "./customError.js";

export type Chat = (prompt: string) => Promise<string>;
export type Upload = { name: string; bytes: Uint8Array };
export type AnalysisResult = {
  overall_score: number;
  selected: boolean;
  skill_scores: Record<string, number>;
  strengths: string[];
  missing_skills: string[];
};

// Accept a reply wrapped in ```json fences as well as bare JSON.
export function parseJson(text: string): unknown {
  let t = text.trim();
  if (t.startsWith("```")) t = t.slice(t.indexOf("\n") + 1, t.lastIndexOf("```"));
  return JSON.parse(t);
}

// Run fn on every item, at most `limit` at a time (like ThreadPoolExecutor(max_workers=3)).
async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

export class ResumeAnalysisAgent {
  private logger = getLogger("agent");
  resumeText = "";
  jdText = "";
  extractedSkills: string[] = [];

  constructor(private chat: Chat, private cutoffScore = 75) {
    this.logger.info("Resume Analysis Agent has been initialized");
  }

  private async readPdf(file: Upload): Promise<string> {
    try {
      this.logger.info("Reading text from a PDF file");
      const pdf = await getDocumentProxy(file.bytes);
      const { text } = await pdfText(pdf, { mergePages: false });
      this.logger.info("PDF read success");
      return text.join("\n");
    } catch (e) {
      this.logger.error("Failed to read PDF file", e);
      throw new CustomError("Failed to read PDF file", e);
    }
  }

  private readTxt(file: Upload): string {
    try {
      this.logger.info("Reading a TXT file");
      const text = new TextDecoder("utf-8", { fatal: true }).decode(file.bytes);
      this.logger.info("TXT file read successfully");
      return text;
    } catch (e) {
      this.logger.error("Failed to read TXT file", e);
      throw new CustomError("Failed to read TXT file", e);
    }
  }

  async extractText(file: Upload): Promise<string> {
    try {
      this.logger.info("Extracting Content from a PDF/TXT file");
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext === "pdf") return await this.readPdf(file);
      if (ext === "txt") return this.readTxt(file);
      this.logger.warning("Unsupported file type");
      return "";
    } catch (e) {
      this.logger.error("Extraction failed", e);
      throw new CustomError("Extraction failed", e);
    }
  }

  async extractSkillsFromJd(jdText: string): Promise<string[]> {
    try {
      this.logger.info("Extracting skills from JD");
      const prompt = `
                Extract only technical skills from the given job description.

                Rules:
                1. Return only in valid JSON format
                2. No markdown
                3. No explanation

                Example:
                ["Python","Docker","AWS"]
                `;
      const reply = await this.chat(prompt + "\n\n" + jdText);
      const skills = parseJson(reply);
      if (Array.isArray(skills)) {
        this.logger.info(`Extracted skills from JD ${JSON.stringify(skills)}`);
        return skills.map(String);
      }
      this.logger.warning("Skill extraction failed due to non compatible types");
      return [];
    } catch (e) {
      this.logger.error("Extraction from JD failed", e);
      throw new CustomError("Extraction from JD failed", e);
    }
  }

  private async evaluateSkill(skill: string): Promise<{ skill: string; score: number }> {
    try {
      this.logger.info(`Evaluating skill ${skill}`);
      const prompt = `
                Evaluate how clearly the resume shows proficiency in "${skill}".

                Resume:
                ${this.resumeText.slice(0, 2500)}

                Return ONLY with valid JSON
                { "skill":"${skill}","score":0-10 }

            `;
      const result = parseJson(await this.chat(prompt)) as { score?: unknown };
      const score = Math.max(0, Math.min(10, Math.trunc(Number(result.score) || 0)));
      return { skill, score };
    } catch (e) {
      this.logger.error("Evaluation of skills failed", e);
      return { skill, score: 0 };
    }
  }

  async evaluateSkills(): Promise<AnalysisResult> {
    try {
      this.logger.info("Evaluation of all skills started");
      const results = await mapLimit(this.extractedSkills, 3, (s) => this.evaluateSkill(s));
      const scores: Record<string, number> = {};
      for (const r of results) scores[r.skill] = r.score;
      const entries = Object.entries(scores);
      const strengths = entries.filter(([, v]) => v >= 7).map(([k]) => k);
      const missing = entries.filter(([, v]) => v <= 5).map(([k]) => k);
      const total = entries.length
        ? Math.trunc((entries.reduce((sum, [, v]) => sum + v, 0) / (10 * entries.length)) * 100)
        : 0;
      this.logger.info("evaluation of skills completed");
      return {
        overall_score: total,
        selected: total >= this.cutoffScore,
        skill_scores: scores,
        strengths,
        missing_skills: missing,
      };
    } catch (e) {
      this.logger.error("Evaluation of all skills failed", e);
      throw new CustomError("Evaluation of all skills failed", e);
    }
  }

  async analyze(resumeFile: Upload, jdFile: Upload): Promise<AnalysisResult> {
    try {
      this.resumeText = await this.extractText(resumeFile);
      this.jdText = await this.extractText(jdFile);
      this.extractedSkills = await this.extractSkillsFromJd(this.jdText);
      return await this.evaluateSkills();
    } catch (e) {
      this.logger.error("Analysis failed", e);
      throw new CustomError("Analysis failed", e);
    }
  }
}
