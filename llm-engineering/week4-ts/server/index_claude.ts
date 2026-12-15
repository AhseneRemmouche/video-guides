// The API behind the React code-optimiser page, Claude edition (no OpenAI key needed).
//   POST /api/optimize  {python, model}  -> streamed C++ port of the Python
// model is "opus" (Claude Opus, in the place of GPT-4o) or "claude" (Claude Sonnet).
// Reads ANTHROPIC_API_KEY from the environment; with it missing it returns a clear
// 400 JSON error instead of crashing.
import "dotenv/config";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { streamText } from "hono/streaming";
import { optimizePython, MissingKeyError, type Model } from "../src/optimize_claude.js";

const app = new Hono();

function parseModel(value: unknown): Model | null {
  return value === "opus" || value === "claude" ? value : null;
}

app.post("/api/optimize", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as {
    python?: unknown;
    model?: unknown;
  };

  const python = typeof body.python === "string" ? body.python : "";
  const model = parseModel(body.model);
  if (!python.trim()) return c.json({ error: "Body must include non-empty 'python'" }, 400);
  if (!model) return c.json({ error: "Body must include model 'opus' or 'claude'" }, 400);

  // Fail fast with a 400 when the key is missing, before streaming starts.
  if (!process.env.ANTHROPIC_API_KEY)
    return c.json({ error: "ANTHROPIC_API_KEY is not set on the server" }, 400);

  return streamText(c, async (stream) => {
    try {
      for await (const chunk of optimizePython(python, model)) {
        await stream.write(chunk);
      }
    } catch (err) {
      // The stream has already started (200), so surface the error inline as a comment.
      const message = err instanceof MissingKeyError ? err.message : String(err);
      await stream.write(`\n// error: ${message}\n`);
    }
  });
});

// Serve the built Claude page (run `npx vite build --config web/vite.claude.config.ts` first); "/" opens index_claude.html.
app.use(
  "/*",
  serveStatic({
    root: "./web/dist-claude",
    rewriteRequestPath: (path) => (path === "/" ? "/index_claude.html" : path),
  }),
);

const port = Number(process.env.PORT ?? 8788);
serve({ fetch: app.fetch, port });
console.log(`LLM Engineering Week 4 API (Claude edition) on http://localhost:${port}`);
