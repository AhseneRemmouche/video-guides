// Guide addition: the detector and the Q&A engine with Claude (default) or Gemini instead of Groq.
// Same methods and return values as the Groq classes, so server.ts does not change.
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { PROMPT, extractName } from "./celebrityDetector.js";
import { questionPrompt } from "./qaEngine.js";

const provider = () => (process.env.LLM_PROVIDER ?? "claude").trim().toLowerCase();
const claudeModel = () => process.env.CLAUDE_MODEL ?? "claude-haiku-5-5";
const geminiModel = () => process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

type Clients = { anthropic?: Pick<Anthropic, "messages">; gemini?: Pick<GoogleGenAI, "models"> };

function claudeText(content: Anthropic.ContentBlock[]): string {
  for (const b of content) if (b.type === "text") return b.text;
  return "";
}

export class CelebrityDetector {
  constructor(private clients: Clients = {}) {}

  async identify(imageBytes: Buffer): Promise<[info: string, name: string]> {
    try {
      let result: string;
      if (provider() === "gemini") {
        const ai = this.clients.gemini ?? new GoogleGenAI({}); // reads GEMINI_API_KEY
        const r = await ai.models.generateContent({
          model: geminiModel(),
          contents: [{ inlineData: { mimeType: "image/jpeg", data: imageBytes.toString("base64") } }, { text: PROMPT }],
        });
        result = r.text ?? "";
      } else {
        const client = this.clients.anthropic ?? new Anthropic(); // reads ANTHROPIC_API_KEY
        const r = await client.messages.create({
          model: claudeModel(),
          max_tokens: 4000,
          messages: [{
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageBytes.toString("base64") } },
              { type: "text", text: PROMPT },
            ],
          }],
        });
        result = claudeText(r.content);
      }
      return [result, extractName(result)];
    } catch (e) {
      console.error("vision call failed:", e);
      return ["Unknown", ""];
    }
  }
}

export class QAEngine {
  constructor(private clients: Clients = {}) {}

  async askAboutCelebrity(name: string, question: string): Promise<string> {
    try {
      if (provider() === "gemini") {
        const ai = this.clients.gemini ?? new GoogleGenAI({});
        const r = await ai.models.generateContent({ model: geminiModel(), contents: questionPrompt(name, question) });
        return r.text ?? "Sorry I couldn't find the answer";
      }
      const client = this.clients.anthropic ?? new Anthropic();
      const r = await client.messages.create({
        model: claudeModel(),
        max_tokens: 4000,
        messages: [{ role: "user", content: questionPrompt(name, question) }],
      });
      return claudeText(r.content);
    } catch (e) {
      console.error("question call failed:", e);
      return "Sorry I couldn't find the answer";
    }
  }
}
