// Like src/common/logger.py: one file per day in logs/, "time - LEVEL - message".
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const LOGS_DIR = "logs";
mkdirSync(LOGS_DIR, { recursive: true });
const LOG_FILE = join(LOGS_DIR, `log_${new Date().toISOString().slice(0, 10)}.log`);

export function getLogger(name: string) {
  const write = (level: string, message: string) =>
    appendFileSync(LOG_FILE, `${new Date().toISOString()} - ${level} - ${name} - ${message}\n`);
  return { info: (m: string) => write("INFO", m), error: (m: string) => write("ERROR", m) };
}
