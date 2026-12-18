// Shared Postgres access for the specialist agents and the audit log.
// Same three helpers as agent/db.py. The SQL keeps the course's :name
// placeholders; they are converted here to pg's $1, $2 ... form.
import pg from "pg";

export type Row = Record<string, unknown>;
type Queryable = { query: (sql: string, values?: unknown[]) => Promise<{ rows: Row[]; rowCount: number | null }> };

let pool: Queryable | null = null;

/** Lets the offline test plug in an in-memory database. */
export function setPool(p: Queryable): void {
  pool = p;
}

function getPool(): Queryable {
  if (!pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    pool = new pg.Pool({ connectionString: url.replace("postgresql+psycopg2://", "postgresql://") }) as Queryable;
  }
  return pool;
}

function toPositional(sql: string, params: Row = {}): [string, unknown[]] {
  const names: string[] = [];
  const text = sql.replace(/(?<!:):([a-zA-Z_]\w*)/g, (_m, name: string) => {
    if (!names.includes(name)) names.push(name);
    return `$${names.indexOf(name) + 1}`;
  });
  return [text, names.map((n) => params[n])];
}

export async function fetchAll(sql: string, params?: Row): Promise<Row[]> {
  return (await getPool().query(...toPositional(sql, params))).rows;
}

export async function fetchOne(sql: string, params?: Row): Promise<Row | null> {
  return (await fetchAll(sql, params))[0] ?? null;
}

export async function execute(sql: string, params?: Row): Promise<number> {
  return (await getPool().query(...toPositional(sql, params))).rowCount ?? 0;
}
