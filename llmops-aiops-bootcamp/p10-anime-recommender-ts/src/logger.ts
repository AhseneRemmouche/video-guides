import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const LOGS_DIR = "logs";
mkdirSync(LOGS_DIR, { recursive: true });
const LOG_FILE = path.join(LOGS_DIR, `log_${new Date().toISOString().slice(0, 10)}.log`);

// Same idea as utils/logger.py: one file per day, "time - LEVEL - message"
function write(level: string, name: string, message: string): void {
  const time = new Date().toISOString().replace("T", " ").slice(0, 23);
  appendFileSync(LOG_FILE, `${time} - ${level} - [${name}] ${message}\n`, "utf-8");
}

export function getLogger(name: string) {
  return {
    info: (message: string) => write("INFO", name, message),
    error: (message: string) => write("ERROR", name, message),
  };
}
