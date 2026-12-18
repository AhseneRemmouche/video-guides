// Port of src/config/config.py. Node 24 loads .env itself (tsx --env-file-if-exists=.env in package.json).
export const GROQ_API_KEY = process.env.GROQ_API_KEY;
// Groq retired llama-3.3-70b-versatile for free/developer accounts on 2026-08-16; this is its suggested replacement.
export const GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";
// "groq" as in the course, "claude" for Anthropic (reads ANTHROPIC_API_KEY itself).
export const LLM_PROVIDER = (
  process.env.LLM_PROVIDER ?? (process.argv.includes("--provider=claude") ? "claude" : "groq")
).toLowerCase();
export const PORT = Number(process.env.PORT ?? 8501); // same port as Streamlit, so the Kubernetes files stay the same
