import { createHmac } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import assert from "node:assert/strict";

const SECRET = "test-webhook-secret";
const received: { body: string; headers: IncomingMessage["headers"] }[] = [];

// A fake webhook service on a random local port, standing in for http://webhook:8001
const fakeWebhook = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    received.push({ body, headers: req.headers });
    res.writeHead(202, { "Content-Type": "application/json" }).end('{"status":"accepted"}');
  });
});

let app: typeof import("../src/main.js").app;

before(async () => {
  await new Promise<void>((resolve) => fakeWebhook.listen(0, "127.0.0.1", resolve));
  process.env.GITHUB_WEBHOOK_SECRET = SECRET;
  process.env.WEBHOOK_SERVICE_URL = `http://127.0.0.1:${(fakeWebhook.address() as AddressInfo).port}`;
  ({ app } = await import("../src/main.js")); // import after the env is set: settings are read once
});
after(() => fakeWebhook.close());

const sign = (body: string, secret = SECRET) =>
  "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

test("health", async () => {
  const r = await app.request("/health");
  assert.deepEqual(await r.json(), { status: "ok" });
});

test("valid signature is forwarded unchanged", async () => {
  const body = JSON.stringify({ action: "opened", number: 1 });
  const r = await app.request("/webhook/github", {
    method: "POST",
    body,
    headers: { "X-Hub-Signature-256": sign(body), "X-GitHub-Event": "pull_request" },
  });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { status: "ok" });
  assert.equal(received.at(-1)?.body, body);
  assert.equal(received.at(-1)?.headers["x-github-event"], undefined); // like the Python gateway
});

test("wrong signature is rejected with 401", async () => {
  const before = received.length;
  const body = '{"action":"opened"}';
  const r = await app.request("/webhook/github", {
    method: "POST",
    body,
    headers: { "X-Hub-Signature-256": sign(body, "wrong") },
  });
  assert.equal(r.status, 401);
  assert.deepEqual(await r.json(), { detail: "Invalid signature" });
  assert.equal(received.length, before);
});

test("missing signature is rejected", async () => {
  const r = await app.request("/webhook/github", { method: "POST", body: "{}" });
  assert.equal(r.status, 401);
});

test("metrics use the instrumentator's names", async () => {
  const text = await (await app.request("/metrics")).text();
  assert.match(text, /http_requests_total\{method="POST",handler="\/webhook\/github",status="2xx"\}/);
  assert.match(text, /http_request_duration_seconds_bucket/);
});
