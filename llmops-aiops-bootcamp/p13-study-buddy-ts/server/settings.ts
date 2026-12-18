// Same values as src/config/settings.py. Keys come from .env (node --env-file-if-exists=.env).
export const settings = {
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  MODEL_NAME: "llama-3.1-8b-instant",
  TEMPERATURE: 0.9,
  MAX_RETRIES: 3,
  // groq (the course) | claude (Anthropic) | fake (offline, canned answers)
  LLM_PROVIDER: process.env.LLM_PROVIDER ?? "groq",
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
  CLAUDE_MODEL: "claude-haiku-5-5",
};
