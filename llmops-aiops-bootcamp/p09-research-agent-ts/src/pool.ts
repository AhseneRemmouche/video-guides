// Port of app/pool.py: one Postgres connection pool per process, created at startup.
import pg from "pg";
import type { Config } from "./config.js";

let pool: pg.Pool | null = null;

export async function initPool(config: Config): Promise<void> {
  pool = new pg.Pool({ connectionString: config.databaseUrl, min: config.dbPoolMin, max: config.dbPoolMax });
  await pool.query("SELECT 1"); // fail at startup, like asyncpg.create_pool, if the database is unreachable
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export function getPool(): pg.Pool {
  if (!pool) throw new Error("Database pool not initialized");
  return pool;
}
