// Day 4 - Counting tokens with Claude (TypeScript port of day4_tokens_claude.py)
// gpt-tokenizer ships OpenAI's vocabulary. Claude's tokenizer is not published, so there
// is no local equivalent that shows token ids. Instead the Anthropic API has a token-counting
// endpoint: send the messages, get back the number of input tokens. It IS an API call
// (needs ANTHROPIC_API_KEY), but it does not run the model and is free.
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";

const claude = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
const MODEL = "claude-haiku-5-5";

async function countTokens(text: string): Promise<number> {
  const result = await claude.messages.countTokens({
    model: MODEL,
    messages: [{ role: "user", content: text }],
  });
  return result.input_tokens;
}

const text = "Hi my name is Ed and I like banoffee pie";

const tokens = await countTokens(text);
console.log(`${text.length} characters became ${tokens} input tokens`);
console.log("(the count includes a few tokens of message formatting around your text)\n");

// Common words are one token each; rare words are split into several pieces.
for (const word of ["pie", "banoffee", "antidisestablishmentarianism"]) {
  console.log(`${JSON.stringify(word)}: ${await countTokens(word)} tokens, same formatting overhead included`);
}
