// Port of src/common/logger.py: one log file per run in logs/, same line format.
// Unlike the course logger, every line is ALSO printed to stdout, so Filebeat can ship it to Kibana.
import fs from "node:fs";
import path from "node:path";

const LOGS_DIR = "logs";
fs.mkdirSync(LOGS_DIR, { recursive: true });

const pad = (n: number) => String(n).padStart(2, "0");
const now = new Date();
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
export const LOG_FILE = path.join(LOGS_DIR, `log_${stamp}.log`);

type Level = "INFO" | "WARNING" | "ERROR";

function write(level: Level, name: string, message: string) {
  const line = `${new Date().toISOString()} - ${level} - ${name} - ${message}`;
  fs.appendFileSync(LOG_FILE, line + "\n");
  console.log(line);
}

export function getLogger(name: string) {
  return {
    info: (msg: string) => write("INFO", name, msg),
    warning: (msg: string) => write("WARNING", name, msg),
    error: (msg: string, err?: unknown) =>
      write("ERROR", name, err instanceof Error ? `${msg}\n${err.stack}` : msg),
  };
}
