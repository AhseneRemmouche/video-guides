import { createHmac, timingSafeEqual } from "node:crypto";
import { pathToFileURL } from "node:url";

import { serve } from "@hono/node-server";
import { Hono } from "hono";
import client from "prom-client";

import { settings } from "./settings.js";

// Prometheus metrics with the same names prometheus-fastapi-instrumentator uses,
// so the course's Grafana dashboard queries work unchanged.
client.collectDefaultMetrics();
const requests = new client.Counter({
  name: "http_requests_total",
  help: "Total number of requests by method, handler and status.",
  labelNames: ["method", "handler", "status"],
});
const latency = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "Request latency in seconds.",
  labelNames: ["method", "handler"],
});

export const app = new Hono();

app.use("*", async (c, next) => {
  const stop = latency.startTimer({ method: c.req.method, handler: c.req.path });
  await next();
  stop();
  requests.inc({ method: c.req.method, handler: c.req.path, status: `${Math.floor(c.res.status / 100)}xx` });
});

export function verifySignature(secret: string, body: Buffer, header: string): boolean {
  const expected = Buffer.from("sha256=" + createHmac("sha256", secret).update(body).digest("hex"));
  const given = Buffer.from(header);
  // timingSafeEqual throws on different lengths, so compare the lengths first
  return given.length === expected.length && timingSafeEqual(given, expected);
}

app.get("/health", (c) => c.json({ status: "ok" }));

app.get("/metrics", async (c) =>
  c.body(await client.register.metrics(), 200, { "Content-Type": client.register.contentType }),
);

app.post("/webhook/github", async (c) => {
  const body = Buffer.from(await c.req.arrayBuffer());
  const signature = c.req.header("X-Hub-Signature-256") ?? "";

  if (!verifySignature(settings.githubWebhookSecret, body, signature)) {
    return c.json({ detail: "Invalid signature" }, 401);
  }

  const response = await fetch(`${settings.webhookServiceUrl}/events`, {
    method: "POST",
    body,
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) {
    return c.json({ detail: `webhook service answered ${response.status}` }, 500);
  }

  return c.json({ status: "ok" });
});

// Start the server only when this file is run directly (not when a test imports it).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  serve({ fetch: app.fetch, port: settings.port, hostname: "0.0.0.0" }, (info) => {
    console.log(`gateway listening on http://0.0.0.0:${info.port}`);
  });
}
