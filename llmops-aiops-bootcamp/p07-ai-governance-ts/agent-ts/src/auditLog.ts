// Hash-chained audit log with the same hashes as agent/audit_log.py, so the
// course's Python dashboard can verify rows written by this service.
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { execute, fetchAll, fetchOne } from "./db.js";

const GENESIS = "0".repeat(64);

/** Same text as Python's json.dumps(x, sort_keys=True, separators=(",", ":")). */
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonical).join(",")}]`;
  if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${canonical(k)}:${canonical(o[k])}`).join(",")}}`;
  }
  // Python escapes every non-ASCII character as \uXXXX; JSON.stringify does not.
  return JSON.stringify(x ?? null).replace(/[\u0080-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

export function entryHash(prev: string, id: string, path: string, input: unknown, result: unknown, at: string): string {
  const text = canonical({ prev_hash: prev, decision_id: id, path, input, result, decided_at: at });
  return createHash("sha256").update(text).digest("hex");
}

type Entry = { decision_id?: string; path?: string; input?: unknown; result?: unknown; timestamp?: string };

async function ingestNow(raw: Buffer): Promise<number> {
  const isGzip = raw[0] === 0x1f && raw[1] === 0x8b;
  const entries = JSON.parse((isGzip ? gunzipSync(raw) : raw).toString("utf8")) as Entry[];
  let count = 0;
  for (const e of entries) {
    if (!e.decision_id) continue;
    if (await fetchOne("SELECT id FROM audit_log WHERE decision_id = :id", { id: e.decision_id })) continue;
    const last = await fetchOne("SELECT entry_hash FROM audit_log ORDER BY id DESC LIMIT 1");
    const prev = (last?.entry_hash as string | undefined) ?? GENESIS;
    const [path, input, result, at] = [e.path ?? "", e.input ?? {}, e.result ?? null, e.timestamp ?? ""];
    await execute(
      `INSERT INTO audit_log (decision_id, opa_path, input, result, decided_at, prev_hash, entry_hash)
       VALUES (:id, :path, :input, :result, :at, :prev, :hash)`,
      {
        id: e.decision_id,
        path,
        input: JSON.stringify(input),
        result: JSON.stringify(result),
        at,
        prev,
        hash: entryHash(prev, e.decision_id, path, input, result, at),
      },
    );
    count++;
  }
  return count;
}

// Node can switch to another upload at every await; two rows would then share
// one prev_hash. This queue makes each upload wait for the one before it.
let queue: Promise<unknown> = Promise.resolve();
export function ingest(raw: Buffer): Promise<number> {
  const job = queue.then(() => ingestNow(raw));
  queue = job.catch(() => undefined);
  return job;
}

export async function verifyChain(): Promise<{ ok: boolean; note: string }> {
  const rows = await fetchAll("SELECT * FROM audit_log ORDER BY id ASC");
  let prev = GENESIS;
  for (const r of rows) {
    if (r.prev_hash !== prev) return { ok: false, note: `entry ${r.id}: prev_hash does not chain (row deleted or moved?)` };
    const again = entryHash(prev, String(r.decision_id), String(r.opa_path), r.input, r.result, String(r.decided_at));
    if (again !== r.entry_hash) return { ok: false, note: `entry ${r.id}: stored hash does not match its content (edited?)` };
    prev = String(r.entry_hash);
  }
  return { ok: true, note: `${rows.length} entries verified, hash chain intact` };
}
