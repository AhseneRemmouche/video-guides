// Guide addition: LLM_PROVIDER=groq (default, the course) | claude | gemini
// Read when the app is created (after .env is loaded), not when this file is imported.
import * as groqDetector from "./celebrityDetector.js";
import * as groqQa from "./qaEngine.js";
import * as claude from "./claude.js";

export const provider = () => (process.env.LLM_PROVIDER ?? "groq").trim().toLowerCase();
const useClaude = () => ["claude", "gemini"].includes(provider());

export function makeDetector() {
  return useClaude() ? new claude.CelebrityDetector() : new groqDetector.CelebrityDetector();
}
export function makeQaEngine() {
  return useClaude() ? new claude.QAEngine() : new groqQa.QAEngine();
}
