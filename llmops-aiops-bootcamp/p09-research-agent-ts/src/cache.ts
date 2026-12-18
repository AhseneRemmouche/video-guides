// Port of app/cache.py: a semantic cache in Redis. A new topic whose embedding is close enough
// (cosine similarity >= threshold) to a stored topic gets the stored report back, with no LLM call.
import { createHash } from "node:crypto";
import type { RedisClientType } from "redis";
import type { Config } from "./config.js";
import { embed } from "./embeddings.js";

const CACHE_PREFIX = "semantic:";
const EMB_PREFIX = "emb:";

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export async function cacheGet(redis: RedisClientType, config: Config, query: string): Promise<string | null> {
  const queryEmb = await embed(query);
  for await (const batch of redis.scanIterator({ MATCH: `${EMB_PREFIX}*` })) {
    for (const key of ([] as string[]).concat(batch)) {
      const stored = await redis.get(key);
      if (stored && cosineSimilarity(queryEmb, JSON.parse(stored)) >= config.cacheSimilarityThreshold) {
        return redis.get(key.replace(EMB_PREFIX, CACHE_PREFIX)); // first match, like the course
      }
    }
  }
  return null;
}

export async function cacheSet(redis: RedisClientType, config: Config, query: string, result: string): Promise<void> {
  // Python uses abs(hash(query)), which changes from process to process; a SHA-256 prefix is stable.
  const keySuffix = createHash("sha256").update(query).digest("hex").slice(0, 16);
  await redis.setEx(`${CACHE_PREFIX}${keySuffix}`, config.cacheTtl, result);
  await redis.setEx(`${EMB_PREFIX}${keySuffix}`, config.cacheTtl, JSON.stringify(await embed(query)));
}
