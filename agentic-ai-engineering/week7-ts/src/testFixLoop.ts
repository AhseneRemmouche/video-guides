// Topic 2: the AI writes code, unit tests judge it, failures go back to the AI.
// The generated module is TypeScript; Node's built-in test runner (via tsx) runs the tests.
// Run: npm run testfix
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chat, type Msg } from "./llm.js";

const TASK = `Write a TypeScript module that exports a function
\`parseDuration(text: string): number\` that converts a duration string into seconds.
Examples: "90s" -> 90, "2m" -> 120, "1h30m" -> 5400, "1h 5m 10s" -> 3910.
Spaces may appear between parts. Throw an Error for empty or invalid input such as "" or "abc" or "5x".`;

// The judge. The model never sees this file, only the failures.
const TESTS = `import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDuration } from "./solution.ts";

test("seconds", () => assert.equal(parseDuration("90s"), 90));
test("minutes", () => assert.equal(parseDuration("2m"), 120));
test("combined", () => assert.equal(parseDuration("1h30m"), 5400));
test("spaces", () => assert.equal(parseDuration("1h 5m 10s"), 3910));
test("empty throws", () => assert.throws(() => parseDuration("")));
test("garbage throws", () => assert.throws(() => parseDuration("abc")));
test("bad unit throws", () => assert.throws(() => parseDuration("5x")));
`;

const SYSTEM =
  "You are a careful TypeScript developer. Reply with ONE ```ts code block containing the complete module, and nothing else.";

function extractCode(reply: string): string {
  const m = reply.match(/```(?:ts|typescript)?\s*\n([\s\S]*?)```/);
  return m ? m[1] : reply;
}

function runTests(code: string): { passed: boolean; report: string } {
  const folder = mkdtempSync(join(tmpdir(), "w7-"));
  try {
    writeFileSync(join(folder, "solution.ts"), code);
    writeFileSync(join(folder, "solution.test.ts"), TESTS);
    const tsxLoader = join(process.cwd(), "node_modules", "tsx", "dist", "loader.mjs");
    const r = spawnSync(process.execPath, ["--import", `file:///${tsxLoader.replace(/\\/g, "/")}`, "--test", "solution.test.ts"], {
      cwd: folder, encoding: "utf8", timeout: 30_000,
    });
    return { passed: r.status === 0, report: (r.stdout + r.stderr).slice(-2500) };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function generateUntilGreen(maxAttempts = 4): Promise<string | null> {
  const messages: Msg[] = [{ role: "system", content: SYSTEM }, { role: "user", content: TASK }];
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const reply = await chat(messages);
    const { passed, report } = runTests(extractCode(reply));
    const summary = report.match(/^. (pass|fail) \d+$/gm);
    console.log(`--- attempt ${attempt}: ${passed ? "PASS" : "FAIL"} ${summary}`);
    if (passed) return extractCode(reply);
    // The feedback: the model's own code plus the exact test report.
    messages.push({ role: "assistant", content: reply });
    messages.push({
      role: "user",
      content: `The unit tests failed. Here is the test report:\n\n${report}\n\nFix the function. Reply with the complete corrected module.`,
    });
  }
  return null;
}

const final = await generateUntilGreen();
console.log("\n=== Final code ===\n" + (final ?? "No passing version within the attempt limit."));
