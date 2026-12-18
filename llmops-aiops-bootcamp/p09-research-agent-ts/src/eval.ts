// Port of app/eval.py: four LLM judges score every report in parallel; scores go to a LangSmith dataset.
import { Client } from "langsmith";
import { traceable } from "langsmith/traceable";
import { buildGraph, emptyState, tzCallOnce } from "./agents.js";
import type { Config } from "./config.js";
import { ltmSearchRelated } from "./memory.js";
import { getPool } from "./pool.js";
import { withRetry } from "./retry.js";

/** What eval.ts needs from LangSmith: local/run-local.ts swaps in a printer when there is no key. */
export interface DatasetLogger {
  readDataset(args: { datasetName: string }): Promise<{ id: string }>;
  createDataset(name: string, args: { description: string }): Promise<{ id: string }>;
  createExample(inputs: object, outputs: object, args: { datasetId: string; metadata: object }): Promise<unknown>;
}
let lsClient: DatasetLogger | null = null;
export const setDatasetLogger = (logger: DatasetLogger) => { lsClient = logger; };
const ls = (): DatasetLogger => (lsClient ??= new Client() as unknown as DatasetLogger);

export function parseScore(text: string): number {
  const m = text.match(/SCORE:\s*(\d+(?:\.\d+)?)\s*\/\s*10/i);
  return m ? Math.round((Number(m[1]) / 10) * 100) / 100 : 0.5;
}

const judge = (config: Config, prompt: string) =>
  withRetry(() => tzCallOnce(config, "research_summarize", prompt), config.llmMaxRetries, config.llmRetryDelay);

type Verdict = { key: string; score: number; comment: string };
const verdict = (config: Config, key: string, text: string): Verdict =>
  ({ key, score: parseScore(text), comment: text.slice(0, config.evalCommentTruncate) });

const evalRelevance = traceable(async (config: Config, topic: string, report: string) => verdict(config, "relevance",
  await judge(config, `Rate how relevant this research report is to the topic '${topic}'.\nReply with exactly: SCORE: X/10 on the first line, then one sentence reason.\n\nReport:\n${report.slice(0, config.evalReportTruncate)}`)),
{ name: "eval:relevance", run_type: "chain" });

const evalCompleteness = traceable(async (config: Config, report: string) => verdict(config, "completeness",
  await judge(config, `Does this research report contain all four required sections: Executive Summary, Key Findings, Analysis, and Conclusion?\nReply with exactly: SCORE: X/10 on the first line, then one sentence reason.\n\nReport:\n${report.slice(0, config.evalReportTruncate)}`)),
{ name: "eval:completeness", run_type: "chain" });

const evalHallucination = traceable(async (config: Config, topic: string, report: string) => verdict(config, "hallucination_risk",
  await judge(config, `Check this report on '${topic}' for hallucinations — fabricated statistics, impossible dates, or claims that contradict well-known facts.\nScore: 1/10 = zero hallucinations detected, 10/10 = many hallucinations.\nReply with exactly: SCORE: X/10 on the first line, then list any suspicious claims.\n\nReport:\n${report.slice(0, config.evalReportTruncate)}`)),
{ name: "eval:hallucination_risk", run_type: "chain" });

const evalQuality = traceable(async (config: Config, topic: string, report: string) => verdict(config, "overall_quality",
  await judge(config, `Rate the overall quality of this research report on '${topic}'.\nConsider: depth of analysis, factual accuracy, writing clarity, logical structure, and practical usefulness to a business analyst.\nReply with exactly: SCORE: X/10 on the first line, then two sentences explaining the rating.\n\nReport:\n${report.slice(0, config.evalReportTruncate)}`)),
{ name: "eval:overall_quality", run_type: "chain" });

export const evaluateReport = traceable(async (config: Config, jobId: string, topic: string, report: string) => {
  const results = await Promise.all([ // the four judges at the same time (asyncio.gather)
    evalRelevance(config, topic, report),
    evalCompleteness(config, report),
    evalHallucination(config, topic, report),
    evalQuality(config, topic, report),
  ]);
  const scores = Object.fromEntries(results.map((r) => [r.key, r.score]));
  try {
    const client = ls();
    let dataset: { id: string };
    try {
      dataset = await client.readDataset({ datasetName: config.langsmithDataset });
    } catch {
      dataset = await client.createDataset(config.langsmithDataset, { description: "Research agent LLM-as-judge evaluation results" });
    }
    await client.createExample({ topic }, { report_preview: report.slice(0, 400) },
      { datasetId: dataset.id, metadata: { job_id: jobId, ...scores } });
  } catch (e) {
    console.warn(`LangSmith logging failed for job ${jobId}: ${e}`);
  }
  return scores;
}, { name: "evaluate-report", run_type: "chain" });

export async function fetchRecentTopics(limit = 10): Promise<string[]> {
  const { rows } = await getPool().query(
    "SELECT topic FROM reports GROUP BY topic ORDER BY MAX(created_at) DESC LIMIT $1", [limit]);
  return rows.map((r) => r.topic);
}

export async function runBatchEvaluation(config: Config, graph: ReturnType<typeof buildGraph>, topics: string[]) {
  const results = [];
  for (const topic of topics) {
    const ltmContext = (await ltmSearchRelated(config, topic)) ?? "";
    const final = await graph.invoke(emptyState(topic, "batch-eval", [], ltmContext));
    const scores = await evaluateReport(config, `batch-${topic.slice(0, 20)}`, topic, final.report);
    results.push({ topic, scores });
  }
  return results;
}
