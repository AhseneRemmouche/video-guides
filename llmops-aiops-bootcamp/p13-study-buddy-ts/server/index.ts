// Start the API (and the built page). Port 8501, the port the Dockerfile and the Kubernetes files use.
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { settings } from "./settings.js";

const port = Number(process.env.PORT ?? 8501);
serve({ fetch: createApp().fetch, port, hostname: "0.0.0.0" }, () =>
  console.log(`Study Buddy API on http://localhost:${port} (provider: ${settings.LLM_PROVIDER})`));
