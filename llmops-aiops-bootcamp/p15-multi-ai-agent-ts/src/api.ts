// Port of app/backend/api.py (FastAPI) to Hono, plus the page that replaces the Streamlit UI.
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { getResponseFromAiAgents } from "./agent.js";
import { settings } from "./settings.js";
import { logger } from "./logger.js";

// The pydantic RequestState model, written with zod
const RequestState = z.object({
  model_name: z.string(),
  system_prompt: z.string(),
  messages: z.array(z.string()),
  allow_search: z.boolean(),
});

export const app = new Hono();

app.get("/", (c) => c.html(readFileSync("public/index.html", "utf-8")));
app.get("/models", (c) => c.json(settings.ALLOWED_MODEL_NAMES));
app.get("/healthz", (c) => c.text("ok"));

app.post("/chat", async (c) => {
  const parsed = RequestState.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) {
    return c.json({ detail: parsed.error.issues.map((i) => ({ loc: ["body", ...i.path], msg: i.message })) }, 422);
  }
  const request = parsed.data;
  logger.info(`Received request for model : ${request.model_name}`);

  if (!settings.ALLOWED_MODEL_NAMES.includes(request.model_name)) {
    logger.warning("Invalid model name");
    return c.json({ detail: "Invalid model name" }, 400);
  }

  try {
    const response = await getResponseFromAiAgents(
      request.model_name,
      request.messages,
      request.allow_search,
      request.system_prompt,
    );
    logger.info(`Successfully got response from AI Agent ${request.model_name}`);
    return c.json({ response });
  } catch (e) {
    logger.error("Some error occurred during response generation");
    throw new HTTPException(500, { message: `Failed to get AI response | Error: ${(e as Error).message}` });
  }
});

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ detail: err.message }, err.status);
  return c.json({ detail: "Internal Server Error" }, 500);
});
