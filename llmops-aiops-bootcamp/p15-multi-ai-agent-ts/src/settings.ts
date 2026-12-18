// Same settings as app/config/settings.py. Node 24 reads .env itself (--env-file-if-exists in package.json).
export const settings = {
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  TAVILY_API_KEY: process.env.TAVILY_API_KEY,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY, // only needed for the Claude model

  // Groq models first, then Claude: any name that starts with "claude" is sent to Anthropic.
  ALLOWED_MODEL_NAMES: ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "claude-haiku-5-5"],

  // One process serves the page and the API, on the port the ECS task maps (8501).
  PORT: Number(process.env.PORT ?? 8501),
};
