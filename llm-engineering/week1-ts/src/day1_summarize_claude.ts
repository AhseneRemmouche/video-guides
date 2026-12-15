// Day 1 - Website Summarizer, Claude edition (TypeScript port of day1_summarize.py)
// A tiny "Reader's Digest of the internet": give it a URL, get back a short summary.
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { fetchWebsite, type Website } from "./scrape.js";

// Check the key the same way the notebook does (Anthropic keys start with sk-ant-)
const apiKey = process.env.ANTHROPIC_API_KEY;
if (!apiKey) {
  console.log("No API key was found - check your .env file");
} else if (!apiKey.startsWith("sk-ant-")) {
  console.log("An API key was found, but it doesn't start sk-ant- - please check it");
} else {
  console.log("API key found and looks good so far!");
}

const MODEL = "claude-haiku-5-5"; // the cheap, fast Claude model (gpt-4o-mini in the video)

// A system prompt tells the model what role to play and how to behave
const systemPrompt =
  "You are an assistant that analyzes the contents of a website and provides a short " +
  "summary, ignoring text that might be navigation related. Respond in markdown.";

// A user prompt is the actual request. We build it from the scraped page.
function userPromptFor(site: Website): string {
  let prompt = `You are looking at a website titled ${site.title}\n`;
  prompt +=
    "The contents of this website is as follows; please provide a short summary of this " +
    "website in markdown. If it includes news or announcements, then summarize these too.\n\n";
  prompt += site.text;
  return prompt;
}

// Claude takes the system prompt as a separate argument (see summarize below),
// so the list of messages holds only the user turn
function messagesFor(site: Website): Anthropic.MessageParam[] {
  return [
    { role: "user", content: userPromptFor(site) },
  ];
}

export async function summarize(url: string): Promise<string> {
  const claude = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  const site = await fetchWebsite(url);
  const response = await claude.messages.create({
    model: MODEL,
    max_tokens: 1000, // required by Claude; room for its thinking plus the answer
    system: systemPrompt,
    messages: messagesFor(site),
  });
  return response.content.find((b) => b.type === "text")?.text ?? "";
}

// Run directly: `npm run day1:claude -- https://example.com` (defaults to edwarddonner.com)
const target = process.argv[2] ?? "https://edwarddonner.com";
console.log(await summarize(target));
