// The HTTP API (Hono). It plays the part of app.py: take the key and two files, run the agent.
import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import { ResumeAnalysisAgent, type Chat, type Upload } from "./agent.js";
import { getLogger } from "./logger.js";

export type AppConfig = {
  label: string;                                  // shown in the sidebar, e.g. "OpenAI"
  keyName: string;                                // env variable that can hold the key
  makeChat: (apiKey?: string) => Chat;
};

const logger = getLogger("api");

async function toUpload(file: File): Promise<Upload> {
  return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}

export function createApp(config: AppConfig) {
  const app = new Hono();

  app.get("/api/health", (c) => c.json({ ok: true }));
  app.get("/api/config", (c) =>
    c.json({ label: config.label, keyName: config.keyName, keyInEnv: Boolean(process.env[config.keyName]) }));

  app.post("/api/analyze", async (c) => {
    const body = await c.req.parseBody();
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    if (!apiKey && !process.env[config.keyName] && config.keyName !== "none") {
      return c.json({ error: `Please enter the ${config.label} API key first` }, 400);
    }
    const resume = body.resume;
    const jd = body.jd;
    if (!(resume instanceof File) || !(jd instanceof File)) {
      return c.json({ error: "Please upload both Resume and JD" }, 400);
    }
    try {
      const agent = new ResumeAnalysisAgent(config.makeChat(apiKey || undefined));
      const result = await agent.analyze(await toUpload(resume), await toUpload(jd));
      return c.json(result);
    } catch (e) {
      logger.error("Request failed", e);
      return c.json({ error: e instanceof Error ? e.message : String(e) }, 500);
    }
  });

  // In production the built React page (dist/web) is served by the same server.
  app.use("/*", serveStatic({ root: "./dist/web" }));
  return app;
}
