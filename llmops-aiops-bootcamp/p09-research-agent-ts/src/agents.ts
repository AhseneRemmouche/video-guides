// Port of app/agents.py: four agents in a LangGraph.js graph, every LLM call through the TensorZero gateway.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { traceable } from "langsmith/traceable";
import type { Config } from "./config.js";
import type { Message } from "./memory.js";
import { withRetry } from "./retry.js";

// The shared state ("notebook"). No reducer: each node's return value replaces the old value.
export const ResearchState = Annotation.Root({
  topic: Annotation<string>,
  session_id: Annotation<string>,
  session_history: Annotation<Message[]>,
  ltm_context: Annotation<string>,
  search_results: Annotation<string[]>,
  summaries: Annotation<string[]>,
  report: Annotation<string>,
  verified: Annotation<boolean>,
  error: Annotation<string>,
  iterations: Annotation<number>,
});
export type State = typeof ResearchState.State;

export async function tzCallOnce(config: Config, functionName: string, message: string): Promise<string> {
  const response = await fetch(`${config.tensorzeroUrl}/inference`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ function_name: functionName, input: { messages: [{ role: "user", content: message }] } }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`TensorZero answered ${response.status}`); // like raise_for_status()
  const data = (await response.json()) as { content: { type: string; text?: string }[] };
  // first TEXT block: thinking models (e.g. a Gemini fallback) put a "thought" block first
  return data.content.find((b) => b.type === "text")?.text ?? "";
}

export const llm = {
  // an object, so tests can swap the call (Python tests replace agents._tz_call the same way)
  call: (config: Config, functionName: string, message: string) =>
    withRetry(() => tzCallOnce(config, functionName, message), config.llmMaxRetries, config.llmRetryDelay),
};

export function buildGraph(config: Config) {
  const search = traceable(async (topic: string, history: Message[]) => {
    console.log(`SearchAgent: researching '${topic}'`);
    let historyCtx = "";
    if (history.length) {
      historyCtx = "\n\nPrevious conversation context (use this to understand what the user already knows and what angle they care about):\n"
        + history.slice(-4).map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
    }
    return llm.call(config, "research_summarize",
      `You are a research specialist. Find and list 5 key facts, recent developments, and important details about: ${topic}. Be thorough and specific.${historyCtx}`);
  }, { name: "agent:search", run_type: "tool" });

  const summarize = traceable(async (results: string[]) => {
    console.log("SummarizeAgent: condensing search results");
    return llm.call(config, "research_summarize",
      `Summarize these research findings into clear, structured bullet points:\n\n${results.join("\n\n")}`);
  }, { name: "agent:summarize", run_type: "tool" });

  const write = traceable(async (topic: string, summaries: string[], ltmContext: string) => {
    console.log("WriterAgent: drafting report");
    const ltmSection = ltmContext
      ? `\n\nPREVIOUS RESEARCH ON A RELATED TOPIC (use this as reference — build on it, correct outdated information, and highlight what has changed):\n${ltmContext.slice(0, 2000)}`
      : "";
    return llm.call(config, "report_write",
      `Write a comprehensive, well-structured research report on: '${topic}'\n\nCurrent research findings:\n${summaries.join("\n\n")}${ltmSection}\n\nInclude: Executive Summary, Key Findings, Analysis, and Conclusion.`);
  }, { name: "agent:writer", run_type: "tool" });

  const critic = traceable(async (report: string) => {
    console.log("CriticAgent: verifying report");
    const check = await llm.call(config, "research_summarize",
      `Review this report for factual consistency and logical coherence. Reply with YES if it passes or NO with a brief reason:\n\n${report.slice(0, config.agentReportTruncate)}`);
    return check.trim().toUpperCase().startsWith("YES");
  }, { name: "agent:critic", run_type: "tool" });

  // The orchestrator: one node per agent, then a decision after "verify".
  const route = (state: State) => {
    if (!state.verified && (state.iterations ?? 0) < config.agentMaxIterations) {
      console.log(`Critic rejected report — retrying (iteration ${state.iterations})`);
      return "search";
    }
    return END;
  };

  return new StateGraph(ResearchState)
    .addNode("search", async (s: State) => ({ search_results: [await search(s.topic, s.session_history ?? [])] }))
    .addNode("summarize", async (s: State) => ({ summaries: [await summarize(s.search_results)] }))
    .addNode("write", async (s: State) => ({
      report: await write(s.topic, s.summaries, s.ltm_context ?? ""),
      iterations: (s.iterations ?? 0) + 1,
    }))
    .addNode("verify", async (s: State) => ({ verified: await critic(s.report) }))
    .addEdge(START, "search")
    .addEdge("search", "summarize")
    .addEdge("summarize", "write")
    .addEdge("write", "verify")
    .addConditionalEdges("verify", route, { search: "search", [END]: END })
    .compile();
}

export const emptyState = (topic: string, sessionId: string, history: Message[], ltmContext: string): State => ({
  topic, session_id: sessionId, session_history: history, ltm_context: ltmContext,
  search_results: [], summaries: [], report: "", verified: false, error: "", iterations: 0,
});
