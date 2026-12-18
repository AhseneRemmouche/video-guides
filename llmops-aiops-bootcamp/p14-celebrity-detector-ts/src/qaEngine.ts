// Port of app/utils/qa_engine.py.
export function questionPrompt(name: string, question: string): string {
  return `
                    You are a AI Assistant that knows a lot about celebrities. You have to answer questions about ${name} concisely and accurately.
                    Question : ${question}
                    `;
}

export class QAEngine {
  apiKey = process.env.GROQ_API_KEY;
  apiUrl = "https://api.groq.com/openai/v1/chat/completions";
  model = process.env.GROQ_TEXT_MODEL ?? "qwen/qwen3.8-27b";

  async askAboutCelebrity(name: string, question: string): Promise<string> {
    const payload = {
      model: this.model,
      messages: [{ role: "user", content: questionPrompt(name, question) }],
      temperature: 0.5,
      max_tokens: 512,
      reasoning_effort: "none",
    };
    const response = await fetch(this.apiUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (response.status === 200) return (await response.json()).choices[0].message.content;
    return "Sorry I couldn't find the answer";
  }
}
