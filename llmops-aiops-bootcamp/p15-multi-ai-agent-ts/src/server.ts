// Replaces app/main.py: one Node process serves the page and the API (no second server, no thread).
import { serve } from "@hono/node-server";
import { app } from "./api.js";
import { settings } from "./settings.js";
import { logger } from "./logger.js";

serve({ fetch: app.fetch, port: settings.PORT, hostname: "0.0.0.0" }, (info) => {
  logger.info(`Multi AI Agent listening on http://localhost:${info.port}`);
});
