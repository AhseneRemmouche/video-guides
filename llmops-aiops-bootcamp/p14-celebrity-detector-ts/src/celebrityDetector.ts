// Port of app/utils/celebrity_detector.py (Groq, OpenAI-compatible chat completions with an image).
export const PROMPT = `You are a celebrity recognition expert AI. 
Identify the person in the image. If known, respond in this format:

- **Full Name**:
- **Profession**:
- **Nationality**:
- **Famous For**:
- **Top Achievements**:

If unknown, return "Unknown".
`;

export function extractName(content: string): string {
  for (const line of content.split(/\r?\n/)) {
    if (line.toLowerCase().startsWith("- **full name**:")) return line.split(":")[1].trim();
  }
  return "Unknown";
}

export class CelebrityDetector {
  apiKey = process.env.GROQ_API_KEY;
  apiUrl = "https://api.groq.com/openai/v1/chat/completions";
  model = process.env.GROQ_VISION_MODEL ?? "qwen/qwen3.8-27b";

  async identify(imageBytes: Buffer): Promise<[info: string, name: string]> {
    const encodedImage = imageBytes.toString("base64");
    const body = {
      model: this.model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: PROMPT },
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${encodedImage}` } },
          ],
        },
      ],
      temperature: 0.3,
      max_tokens: 1024,
      reasoning_effort: "none",
    };
    const response = await fetch(this.apiUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status === 200) {
      const result: string = (await response.json()).choices[0].message.content;
      return [result, extractName(result)];
    }
    return ["Unknown", ""];
  }
}
