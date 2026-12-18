// Same line format as app/common/logger.py: "<time> - <LEVEL> - <message>", to logs/log_YYYY-MM-DD.log and stdout.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const LOGS_DIR = "logs";
mkdirSync(LOGS_DIR, { recursive: true });
const LOG_FILE = join(LOGS_DIR, `log_${new Date().toISOString().slice(0, 10)}.log`);

function write(level: string, message: string) {
  const line = `${new Date().toISOString().replace("T", " ").replace("Z", "")} - ${level} - ${message}`;
  appendFileSync(LOG_FILE, line + "\n");
  console.log(line); // ECS sends stdout to CloudWatch Logs
}

export const logger = {
  info: (m: string) => write("INFO", m),
  warning: (m: string) => write("WARNING", m),
  error: (m: string) => write("ERROR", m),
};
