// Port of app/main.py: the API, the rate limiter, the background worker and every endpoint.
import { randomUUID } from "node:crypto";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { createClient, type RedisClientType } from "redis";
import { buildGraph, emptyState } from "./agents.js";
import { requireApiKey } from "./auth.js";
import { cacheGet, cacheSet } from "./cache.js";
import { type Config, loadConfig } from "./config.js";
import { HttpError } from "./errors.js";
import { evaluateReport, fetchRecentTopics, runBatchEvaluation } from "./eval.js";
import { validateInput, validateOutput } from "./guardrails.js";
import { dbMigrate, ltmDiff, ltmSearch, ltmSearchRelated, ltmStore, sessionAdd, sessionGet } from "./memory.js";
import { generateJsonReport, generatePdf, getReportDiff } from "./output.js";
import { closePool, initPool } from "./pool.js";
import { ackJob, consumeJobs, ensureGroup, getResult, pushJob, setResult } from "./queue.js";

export async function startServer(port = Number(process.env.PORT ?? 8000), host = "0.0.0.0") {
  const config: Config = await loadConfig();

  // "lifespan": connect everything before the first request
  const redis = createClient({ url: config.redisUrl }) as RedisClientType;
  await redis.connect();
  const workerRedis = redis.duplicate() as RedisClientType; // the blocking XREADGROUP gets its own connection
  await workerRedis.connect();
  await initPool(config);
  await dbMigrate(config);
  const graph = buildGraph(config);

  const rateLimit = async (req: Request, _res: Response, next: NextFunction) => {
    const key = `ratelimit:${req.socket.remoteAddress}`; // behind an ALB this is the ALB's address (as in Python)
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, config.rateLimitWindow);
    if (count > config.rateLimitRequests) return next(new HttpError(429, "Rate limit exceeded. Try again later."));
    next();
  };

  async function processJob(data: Record<string, string>, msgId: string) {
    const { job_id: jobId, topic, session_id: sessionId } = data;
    const outputFormat = data.output_format ?? "text";
    const log = (m: string) => console.log(`[job.${jobId.slice(0, 8)}] ${m}`);
    try {
      log(`Starting job for topic: ${topic}`);
      const sessionHistory = await sessionGet(redis, sessionId);
      let reportText: string;
      const cached = await cacheGet(redis, config, topic);
      if (cached) {
        log("Cache hit");
        reportText = cached;
        await ltmStore(config, topic, reportText, randomUUID());
      } else {
        const ltmHit = await ltmSearch(config, topic);
        if (ltmHit) {
          log("LTM hit");
          reportText = ltmHit.report;
          await ltmStore(config, topic, reportText, randomUUID());
        } else {
          log("Running multi-agent pipeline");
          const ltmContext = (await ltmSearchRelated(config, topic)) ?? "";
          if (ltmContext) log("Found related LTM context for writer agent");
          const finalState = await graph.invoke(emptyState(topic, sessionId, sessionHistory, ltmContext));
          reportText = finalState.report;
          const [ok, reason] = await validateOutput(config, reportText);
          if (!ok) {
            await setResult(redis, config, jobId, { status: "blocked", error: reason });
            return; // the finally block acknowledges the job
          }
          await cacheSet(redis, config, topic, reportText);
          await ltmStore(config, topic, reportText, randomUUID());
        }
      }
      await sessionAdd(redis, config, sessionId, "assistant", reportText.slice(0, config.sessionContentTruncate));
      const diff = await ltmDiff(config, topic);
      const result: Record<string, unknown> = { status: "done", topic, report: reportText, diff };
      void evaluateReport(config, jobId, topic, reportText).catch((e) => console.warn(`eval failed: ${e}`));
      if (outputFormat === "pdf") {
        result.pdf_base64 = (await generatePdf(topic, reportText)).toString("base64");
      } else if (outputFormat === "json") {
        result.structured = generateJsonReport(topic, reportText, jobId, new Date());
      }
      await setResult(redis, config, jobId, result);
      log("Job completed successfully");
    } catch (e) {
      console.error(`[job.${jobId.slice(0, 8)}] Job failed:`, e);
      await setResult(redis, config, jobId, { status: "error", error: String(e) });
    } finally {
      await ackJob(redis, config, msgId);
    }
  }

  async function workerLoop() {
    await ensureGroup(workerRedis, config);
    for (;;) {
      try {
        for (const job of await consumeJobs(workerRedis, config)) void processJob(job.data, job.msgId);
      } catch {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  void workerLoop();

  const app = express();
  app.use(cors({ origin: "*", methods: ["GET", "POST"], allowedHeaders: "*" }));
  app.use(express.json());
  const auth = requireApiKey(config);

  app.get("/", (_req, res) => res.sendFile(process.env.INDEX_HTML ?? "/app/index.html"));

  app.get("/health", async (_req, res) => {
    let redisOk = true;
    try { await redis.ping(); } catch { redisOk = false; }
    res.json({ status: redisOk ? "ok" : "degraded", redis: redisOk ? "ok" : "error" });
  });

  app.post("/research", auth, rateLimit, async (req, res) => {
    const { topic, session_id = "", output_format = "text" } = req.body ?? {};
    if (typeof topic !== "string") throw new HttpError(422, "topic is required"); // pydantic would answer 422
    const [ok, reason] = await validateInput(config, topic);
    if (!ok) throw new HttpError(400, reason);
    const sessionId = session_id || randomUUID();
    await sessionAdd(redis, config, sessionId, "user", topic);
    const jobId = await pushJob(redis, config, topic, sessionId, output_format);
    res.json({ job_id: jobId, session_id: sessionId });
  });

  app.get("/result/:jobId", auth, async (req, res) => {
    const result = await getResult(redis, config, String(req.params.jobId));
    res.json(result ?? { status: "pending" });
  });

  app.get("/session/:sessionId", auth, async (req, res) => {
    res.json({ session_id: req.params.sessionId, messages: await sessionGet(redis, String(req.params.sessionId)) });
  });

  app.get("/diff/:topic", auth, async (req, res) => {
    const diff = await getReportDiff(config, String(req.params.topic));
    res.json({ topic: req.params.topic, diff: diff ?? "No previous report found." });
  });

  app.get("/result/:jobId/pdf", auth, async (req, res) => {
    const result = await getResult(redis, config, String(req.params.jobId));
    if (!result || result.status !== "done") throw new HttpError(404, "Report not ready");
    res.setHeader("Content-Disposition", `attachment; filename=${req.params.jobId}.pdf`);
    res.type("application/pdf").send(await generatePdf(result.topic ?? "Report", result.report));
  });

  app.get("/stats", auth, async (_req, res) => {
    const info = Object.fromEntries((await redis.info()).split("\r\n").filter((l) => l.includes(":"))
      .map((l) => l.split(":") as [string, string]));
    const count = async (match: string) => {
      let n = 0;
      for await (const batch of redis.scanIterator({ MATCH: match })) n += ([] as string[]).concat(batch).length;
      return n;
    };
    res.json({
      redis: {
        total_keys: await redis.dbSize(),
        cache_entries: await count("semantic:*"),
        active_sessions: await count("session:*"),
        memory_used_mb: Math.round((Number(info.used_memory) / 1024 / 1024) * 100) / 100,
        connected_clients: Number(info.connected_clients),
        uptime_hours: Math.round((Number(info.uptime_in_seconds) / 3600) * 10) / 10,
      },
      tensorzero_url: config.tensorzeroUrl,
      guardrail_id: config.bedrockGuardrailId,
    });
  });

  app.get("/evaluate/:jobId", auth, async (req, res) => {
    const result = await getResult(redis, config, String(req.params.jobId));
    if (!result || result.status !== "done") throw new HttpError(404, "Job not done yet");
    const scores = await evaluateReport(config, String(req.params.jobId), result.topic, result.report);
    res.json({ job_id: req.params.jobId, topic: result.topic, scores });
  });

  app.post("/run-evaluation", auth, async (req, res) => {
    const topics: string[] = req.body?.topics?.length ? req.body.topics : await fetchRecentTopics();
    if (!topics.length) throw new HttpError(400, "No topics found. Submit at least one research job first.");
    void runBatchEvaluation(config, graph, topics).catch((e) => console.warn(`batch eval failed: ${e}`));
    res.json({ message: "Batch evaluation started in background", topics: topics.length });
  });

  // FastAPI-style errors: {"detail": "..."} with the status code
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ detail: err.detail });
    console.error(err);
    res.status(500).json({ detail: "Internal Server Error" });
  });

  const server = app.listen(port, host, () => console.log(`Research Agent API on http://${host}:${port}`));
  const shutdown = async () => {
    server.close();
    await workerRedis.disconnect().catch(() => {});
    await redis.quit().catch(() => {});
    await closePool();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return server;
}

// `node dist/src/main.js` (the container) starts the server; local/run-local.ts calls startServer() itself.
if (process.argv[1]?.replace(/\\/g, "/").endsWith("/src/main.js")) {
  void startServer();
}
