// Port of app/memory.py: short-term memory (last N messages per session, in Redis) and long-term memory
// (every report in Postgres with a pgvector embedding of its topic).
import { structuredPatch } from "diff";
import type { RedisClientType } from "redis";
import type { Config } from "./config.js";
import { embed, toVector } from "./embeddings.js";
import { getPool } from "./pool.js";

export interface Message { role: string; content: string }

export async function sessionAdd(redis: RedisClientType, config: Config, sessionId: string, role: string, content: string) {
  const key = `session:${sessionId}`;
  await redis.rPush(key, JSON.stringify({ role, content }));
  await redis.lTrim(key, -config.sessionMaxMessages, -1); // keep only the last N messages
  await redis.expire(key, config.sessionTtl);
}

export async function sessionGet(redis: RedisClientType, sessionId: string): Promise<Message[]> {
  const messages = await redis.lRange(`session:${sessionId}`, 0, -1);
  return messages.map((m) => JSON.parse(m));
}

export async function dbMigrate(config: Config) {
  const pool = getPool();
  await pool.query("CREATE EXTENSION IF NOT EXISTS vector");
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reports (
      id         TEXT PRIMARY KEY,
      topic      TEXT NOT NULL,
      report     TEXT NOT NULL,
      embedding  vector(384),
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )`);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS reports_embedding_idx
    ON reports USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = ${config.ivfflatLists})`);
  await pool.query("CREATE INDEX IF NOT EXISTS reports_topic_idx ON reports (topic)");
  await pool.query("CREATE INDEX IF NOT EXISTS reports_created_idx ON reports (created_at DESC)");
}

/** UTC time without a zone, like Python's datetime.utcnow() going into a TIMESTAMP column. */
export const utcNow = () => new Date().toISOString().replace("Z", "");

export async function ltmStore(config: Config, topic: string, report: string, reportId: string) {
  const embedding = toVector(await embed(topic));
  await getPool().query(
    `INSERT INTO reports (id, topic, report, embedding, created_at)
     VALUES ($1, $2, $3, $4::vector, $5)
     ON CONFLICT (id) DO NOTHING`,
    [reportId, topic, report, embedding, utcNow()],
  );
}

export async function ltmSearch(config: Config, topic: string) {
  const embedding = toVector(await embed(topic));
  const { rows } = await getPool().query(
    `SELECT id, topic, report, created_at,
            1 - (embedding <=> $1::vector) AS similarity
     FROM reports
     WHERE created_at > NOW() - ($2 || ' days')::INTERVAL
       AND 1 - (embedding <=> $1::vector) > $3
     ORDER BY similarity DESC LIMIT 1`,
    [embedding, String(config.ltmDays), config.ltmThreshold],
  );
  return rows[0] ?? null;
}

export async function ltmSearchRelated(config: Config, topic: string): Promise<string | null> {
  // a related (not identical) earlier report, used as reference by the writer agent
  const embedding = toVector(await embed(topic));
  const { rows } = await getPool().query(
    `SELECT report FROM reports
     WHERE 1 - (embedding <=> $1::vector) BETWEEN 0.5 AND $2
     ORDER BY created_at DESC LIMIT 1`,
    [embedding, config.ltmThreshold - 0.01],
  );
  return rows[0]?.report ?? null;
}

/** A unified diff (difflib.unified_diff style): ---/+++ headers, @@ hunks, +/- lines. */
export function unifiedDiff(oldText: string, newText: string, fromFile: string, toFile: string): string[] {
  const patch = structuredPatch(fromFile, toFile, oldText, newText, "", "", { context: 3 });
  if (!patch.hunks.length) return [];
  const lines = [`--- ${fromFile}`, `+++ ${toFile}`];
  for (const h of patch.hunks) {
    lines.push(`@@ -${h.oldStart},${h.oldLines} +${h.newStart},${h.newLines} @@`, ...h.lines);
  }
  return lines;
}

export async function ltmDiff(config: Config, topic: string): Promise<string | null> {
  const { rows } = await getPool().query(
    "SELECT report, created_at FROM reports WHERE topic = $1 ORDER BY created_at DESC LIMIT 2",
    [topic],
  );
  if (rows.length < 2) return null;
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const lines = unifiedDiff(rows[1].report, rows[0].report,
    `previous (${day(rows[1].created_at)})`, `latest (${day(rows[0].created_at)})`);
  return lines.slice(0, config.ltmDiffLimit * 10).join("\n") || "No significant changes detected.";
}
