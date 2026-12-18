// Port of app/queue.py: a job queue on a Redis Stream with a consumer group.
import { randomUUID } from "node:crypto";
import type { RedisClientType } from "redis";
import type { Config } from "./config.js";

export interface Job { msgId: string; data: Record<string, string> }

export async function pushJob(redis: RedisClientType, config: Config, topic: string, sessionId: string, outputFormat: string) {
  const jobId = randomUUID();
  await redis.xAdd(config.streamKey, "*", { job_id: jobId, topic, session_id: sessionId, output_format: outputFormat });
  return jobId;
}

export async function getResult(redis: RedisClientType, config: Config, jobId: string) {
  const data = await redis.get(`result:${jobId}`);
  return data ? JSON.parse(data) : null;
}

export async function setResult(redis: RedisClientType, config: Config, jobId: string, result: object) {
  await redis.setEx(`result:${jobId}`, config.resultTtl, JSON.stringify(result));
}

export async function ensureGroup(redis: RedisClientType, config: Config) {
  try {
    await redis.xGroupCreate(config.streamKey, config.consumerGroup, "0", { MKSTREAM: true });
  } catch {
    // BUSYGROUP: the group exists already (the Python version also swallows every error here)
  }
}

/** Blocks up to 5 s. Give it its own connection: a blocking read holds the connection while it waits. */
export async function consumeJobs(redis: RedisClientType, config: Config): Promise<Job[]> {
  const reply = (await redis.xReadGroup(config.consumerGroup, config.consumerName,
    { key: config.streamKey, id: ">" }, { COUNT: 1, BLOCK: 5000 })) as
    | { name: string; messages: { id: string; message: Record<string, string> }[] }[]
    | null;
  if (!reply) return [];
  return reply.flatMap((stream) => stream.messages.map((m) => ({ msgId: m.id, data: m.message })));
}

export async function ackJob(redis: RedisClientType, config: Config, msgId: string) {
  await redis.xAck(config.streamKey, config.consumerGroup, msgId);
}
