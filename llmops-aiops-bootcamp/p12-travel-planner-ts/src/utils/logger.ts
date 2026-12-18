// Port of src/utils/logger.py: one file per day in logs/, same line format, and the same lines on stdout
// (so Filebeat can collect them in Kubernetes).
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const LOGS_DIR = "logs";
mkdirSync(LOGS_DIR, { recursive: true });

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const day = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const LOG_FILE = join(LOGS_DIR, `log_${day(new Date())}.log`);

function write(level: "INFO" | "ERROR", message: string) {
  const d = new Date();
  // 2026-12-15 22:59:35,895 - INFO - message   (the Python logging default time format)
  const time = `${day(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())},${pad(d.getMilliseconds(), 3)}`;
  const line = `${time} - ${level} - ${message}`;
  appendFileSync(LOG_FILE, line + "\n", "utf8");
  console.log(line);
}

export function getLogger(_name: string) {
  return { info: (m: string) => write("INFO", m), error: (m: string) => write("ERROR", m) };
}
