// Same two settings as config/config.py. Node reads .env itself (node --env-file-if-exists=.env).
export const GROQ_API_KEY = process.env.GROQ_API_KEY ?? "";
export const MODEL_NAME = "llama-3.1-8b-instant";
