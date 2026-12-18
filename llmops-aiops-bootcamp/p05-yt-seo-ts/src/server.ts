import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { getVideoMetadata, type VideoMetadata } from "./utils/videoExtractor.js";
import { SEOEngine, type Insights } from "./core/seoEngine.js";
import { SEOEngineClaude } from "./core/seoEngineClaude.js";
import { getLogger } from "./common/logger.js";

const logger = getLogger("server");
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const PORT = Number(process.env.PORT ?? 8501); // same port as Streamlit, so the Kubernetes files stay the same

// The two jobs the page asks for. Tests swap them for fakes.
export const deps = {
  metadata: (url: string): Promise<VideoMetadata> => getVideoMetadata(url),
  insights: (metadata: VideoMetadata, apiKey: string, provider: string): Promise<Insights> =>
    provider === "openai"
      ? new SEOEngine(apiKey || undefined).generate(metadata)
      : new SEOEngineClaude(apiKey || undefined, provider).generate(metadata),
};

async function readJson(req: http.IncomingMessage): Promise<any> {
  let body = "";
  for await (const chunk of req) body += chunk;
  return JSON.parse(body || "{}");
}

function send(res: http.ServerResponse, status: number, data: unknown, type = "application/json") {
  res.writeHead(status, { "Content-Type": type });
  res.end(type === "application/json" ? JSON.stringify(data) : (data as string));
}

export const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && (req.url === "/" || req.url === "/app.js")) {
      const file = req.url === "/" ? "index.html" : "app.js";
      const type = file.endsWith(".html") ? "text/html; charset=utf-8" : "text/javascript";
      return send(res, 200, fs.readFileSync(path.join(PUBLIC_DIR, file), "utf8"), type);
    }
    if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { status: "ok" });
    if (req.method === "POST" && req.url === "/api/metadata") {
      const { url } = await readJson(req);
      return send(res, 200, await deps.metadata(url));
    }
    if (req.method === "POST" && req.url === "/api/insights") {
      const { metadata, apiKey, provider = "openai" } = await readJson(req);
      const keyName = { openai: "OPENAI_API_KEY", claude: "ANTHROPIC_API_KEY", gemini: "GOOGLE_API_KEY" }[provider as string];
      if (!apiKey && !(keyName && process.env[keyName])) return send(res, 400, { error: "Add the API Key First" });
      // The key arrives with this one request and is never stored on the server.
      const data = await deps.insights(metadata, apiKey ?? "", provider);
      logger.info("SEO Insights Generated successfully");
      return send(res, 200, data);
    }
    send(res, 404, { error: "Not found" });
  } catch (e) {
    logger.error(`Unexpected Error : ${e}`);
    send(res, 500, { error: "Unexpected error. Check logs for more details" });
  }
});

// Start listening only when run directly (tests import this file without starting it)
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  server.listen(PORT, "0.0.0.0", () => console.log(`YT SEO Insights on http://localhost:${PORT}`));
}
