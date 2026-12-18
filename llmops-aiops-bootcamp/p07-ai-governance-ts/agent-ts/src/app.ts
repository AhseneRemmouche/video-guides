// The HTTP routes of the agent service (agent/main.py), on Hono.
import { randomUUID } from "node:crypto";
import { Hono } from "hono";
import { ingest } from "./auditLog.js";
import { AuthError, requireHuman } from "./auth.js";
import { CHAT_GRAPH } from "./graph.js";

type ChatBody = {
  message: string;
  model_version?: string | null;
  force_agent?: string | null;
  force_tool?: { name: string; args?: Record<string, unknown> } | null;
};

export function createApp(spiffeId: string): Hono {
  const app = new Hono();

  app.get("/health", (c) => c.json({ status: "ok", spiffe_id: spiffeId }));

  // OPA's decision_logs plugin posts here (a gzip JSON array).
  app.post("/internal/audit-log", async (c) =>
    c.json({ ingested: await ingest(Buffer.from(await c.req.arrayBuffer())) }),
  );

  app.post("/chat", async (c) => {
    let human;
    try {
      human = await requireHuman(c.req.header("authorization"));
    } catch (e) {
      if (e instanceof AuthError) return c.json({ detail: e.message }, e.status);
      throw e;
    }
    const body = (await c.req.json()) as ChatBody;
    if (typeof body.message !== "string") return c.json({ detail: "message is required" }, 422);

    const s = await CHAT_GRAPH.invoke({
      message: body.message,
      role: human.role, // from the verified token, never from the request body
      spiffeId,
      humanUser: human.user,
      modelVersion: body.model_version ?? null,
      forceAgent: body.force_agent ?? null,
      forceTool: body.force_tool ? { name: body.force_tool.name, args: body.force_tool.args ?? {} } : null,
      layers: [],
      blockedAt: null,
      answer: null,
    });

    return c.json({
      request_id: randomUUID(),
      message: body.message,
      role: human.role,
      answer: s.answer,
      blocked: s.blockedAt !== null,
      blocked_at_layer: s.blockedAt,
      spiffe_id: spiffeId,
      layer_results: s.layers,
    });
  });

  return app;
}
