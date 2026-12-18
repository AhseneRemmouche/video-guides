import fs from "node:fs";
import path from "node:path";

const LOGS_DIR = "logs";
fs.mkdirSync(LOGS_DIR, { recursive: true });

// One file per start, like log_2026-12-15_10-30-00.log in the Python version
const stamp = new Date().toISOString().slice(0, 19).replace("T", "_").replaceAll(":", "-");
const LOG_FILE = path.join(LOGS_DIR, `log_${stamp}.log`);

function write(level: string, name: string, message: string): void {
  const line = `${new Date().toISOString()} - ${level} - ${name} - ${message}\n`;
  fs.appendFileSync(LOG_FILE, line);
}

export function getLogger(name: string) {
  return {
    info: (message: string) => write("INFO", name, message),
    error: (message: string) => write("ERROR", name, message),
  };
}
