// Day 5 - Multimodal with Claude + Gemini (no OpenAI key)
// artist():     generate an image with a Gemini image model (needs billing on the Google AI
//               Studio project: image models have no free tier, without billing you get 429)
// talker():     turn text into speech with Gemini TTS (free tier) - returns a ready WAV
// transcribe(): turn speech back into text with Gemini (free tier) - Whisper's job
// combined agent: the Day 4 Claude tool loop, then draw the destination and speak the reply.
import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { getTicketPrice, tools, SYSTEM_MESSAGE } from "./day4_tools_claude.js";

export const IMAGE_MODEL = "gemini-3.1-flash-image";
export const TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const STT_MODEL = "gemini-3.5-flash-lite";
export const CHAT_MODEL = "claude-haiku-5-5";

// The Interactions API (image + speech) needs API version v1beta.
function geminiClient(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY, httpOptions: { apiVersion: "v1beta" } });
}

// Generate an image and return the raw bytes (b64 decoded) with their mime type.
export async function artist(gemini: GoogleGenAI, city: string): Promise<{ data: Buffer; mimeType: string }> {
  const interaction = await gemini.interactions.create({
    model: IMAGE_MODEL,
    input:
      `An image representing a vacation in ${city}, showing tourist spots and everything ` +
      `unique about ${city}, in a vibrant pop-art style`,
  });
  const image = interaction.output_image;
  if (!image?.data) throw new Error("No image returned");
  return { data: Buffer.from(image.data, "base64"), mimeType: image.mime_type ?? "image/png" };
}

// Turn text into speech and return the raw audio bytes (WAV, 24 kHz mono, header included).
export async function talker(gemini: GoogleGenAI, message: string): Promise<Buffer> {
  const interaction = await gemini.interactions.create({
    model: TTS_MODEL,
    input: [{ type: "user_input", content: [{ type: "text", text: message }] }],
    response_format: { type: "audio" },
    generation_config: { speech_config: [{ voice: "Charon" }] }, // deep voice, like "onyx"
  });
  const audio = interaction.output_audio?.data;
  if (!audio) throw new Error("No audio returned");
  return Buffer.from(audio, "base64");
}

// Speech to text: the audio goes inline, next to the instruction.
export async function transcribe(gemini: GoogleGenAI, wav: Buffer): Promise<string> {
  const response = await gemini.models.generateContent({
    model: STT_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          { text: "Transcribe this audio exactly." },
          { inlineData: { mimeType: "audio/wav", data: wav.toString("base64") } },
        ],
      },
    ],
  });
  return response.text ?? "";
}

// The combined agent: run the airline tool-call loop, then draw + speak.
export async function multimodalChat(
  claude: Anthropic,
  gemini: GoogleGenAI,
  message: string,
): Promise<{ reply: string; cities: string[]; audio: Buffer }> {
  // Remember which city the tool looked at so we know what to draw, without re-running it.
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: message }];
  const ask = () =>
    claude.messages.create({ model: CHAT_MODEL, max_tokens: 1000, system: SYSTEM_MESSAGE, messages, tools });
  let response = await ask();
  const cities: string[] = [];

  while (response.stop_reason === "tool_use") {
    messages.push({ role: "assistant", content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of response.content) {
      if (block.type === "tool_use" && block.name === "get_ticket_price") {
        const args = block.input as { destination_city: string };
        cities.push(args.destination_city);
        results.push({ type: "tool_result", tool_use_id: block.id, content: getTicketPrice(args.destination_city) });
      }
    }
    messages.push({ role: "user", content: results });
    response = await ask();
  }

  const reply = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const audio = await talker(gemini, reply);
  return { reply, cities, audio };
}

async function main(): Promise<void> {
  if (!process.env.ANTHROPIC_API_KEY || !process.env.GOOGLE_API_KEY) {
    console.log("ANTHROPIC_API_KEY and GOOGLE_API_KEY are needed. See .env.example.");
    console.log(`Would use image model '${IMAGE_MODEL}' and TTS model '${TTS_MODEL}'.`);
    return;
  }
  const claude = new Anthropic();
  const gemini = geminiClient();
  await mkdir("outputs", { recursive: true });

  const { reply, cities, audio } = await multimodalChat(claude, gemini, "How much is a ticket to Tokyo?");
  console.log("Assistant:", reply);
  await writeFile("outputs/day5-reply.wav", audio);
  console.log(`Wrote outputs/day5-reply.wav (${audio.length} bytes)`);
  console.log("Transcript:", await transcribe(gemini, audio));

  if (cities.length > 0) {
    try {
      const image = await artist(gemini, cities[0]!);
      const file = `outputs/day5-city.${image.mimeType.split("/")[1]}`;
      await writeFile(file, image.data);
      console.log(`Wrote ${file}`);
    } catch (err) {
      // Without billing on the Google AI Studio project this is a 429 (no free tier for images).
      console.log("[image skipped]", String(err).slice(0, 160));
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
