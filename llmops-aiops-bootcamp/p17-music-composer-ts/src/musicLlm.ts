import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatGroq } from "@langchain/groq";

// LLM_PROVIDER=claude uses Anthropic instead of Groq (not in the video)
export async function makeLlm(temperature = 0.7): Promise<BaseChatModel> {
  if ((process.env.LLM_PROVIDER ?? "groq").toLowerCase() === "claude") {
    const { ChatAnthropic } = await import("@langchain/anthropic");
    // low effort keeps the model's thinking short; 4000 tokens leave room for thinking plus the answer
    return new ChatAnthropic({
      model: process.env.CLAUDE_MODEL ?? "claude-haiku-5-5",
      maxTokens: 4000,
      invocationKwargs: { output_config: { effort: "low" } },
    });
  }
  return new ChatGroq({
    temperature,
    apiKey: process.env.GROQ_API_KEY,
    model: process.env.GROQ_MODEL ?? "openai/gpt-oss-20b",
  });
}

export class MusicLLM {
  constructor(private llm: BaseChatModel) {}

  static async create(temperature = 0.7): Promise<MusicLLM> {
    return new MusicLLM(await makeLlm(temperature));
  }

  private async ask(template: string, values: Record<string, string>): Promise<string> {
    const chain = ChatPromptTemplate.fromTemplate(template).pipe(this.llm);
    const answer = await chain.invoke(values);
    return answer.text.trim(); // .text joins the text blocks, whatever the provider
  }

  generateMelody(input: string) {
    return this.ask(
      "Generate a melody based on this input: {input}. Represent it as a space seperated notes (eg., C4 D4 E4). Output only the notes.",
      { input },
    );
  }

  generateHarmony(melody: string) {
    return this.ask(
      "Create harmony chords for this melody: {melody}. Format: C4-E4-G4 F4-A4-C5. Output only the chords.",
      { melody },
    );
  }

  generateRhythm(melody: string) {
    return this.ask(
      "Suggest rhythm durations (in beats) for this melody: {melody}. Format: 1.0 0.5 0.5 2.0. Output only the numbers.",
      { melody },
    );
  }

  adaptStyle(style: string, melody: string, harmony: string, rhythm: string) {
    return this.ask(
      "Adapt to {style} style: \n Melody: {melody}\nHarmony: {harmony}\n Rhythm: {rhythm}\nOutput single string summary",
      { style, melody, harmony, rhythm },
    );
  }
}
