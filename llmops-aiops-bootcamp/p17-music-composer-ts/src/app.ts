import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MusicLLM } from "./musicLlm.ts";
import { generateWavBytesFromNotesFreq, noteToFrequencies, notesToMidiBytes } from "./utils.ts";

export const STYLES = ["Sad", "Happy", "Jazz", "Romantic", "Extreme"];
const here = path.dirname(fileURLToPath(import.meta.url));

// makeGenerator is a parameter so that tests can pass a fake model
export function createApp(makeGenerator: () => Promise<MusicLLM> = () => MusicLLM.create()) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(here, "..", "public")));

  app.get("/health", (_req, res) => {
    res.send("ok");
  });

  app.post("/api/compose", async (req, res) => {
    const prompt = String(req.body?.prompt ?? "").trim();
    const style = STYLES.includes(req.body?.style) ? req.body.style : "Sad";
    if (!prompt) {
      res.status(400).json({ error: "Describe the music you want to compose" });
      return;
    }
    try {
      const generator = await makeGenerator();
      const melody = await generator.generateMelody(prompt);
      const harmony = await generator.generateHarmony(melody);
      const rhythm = await generator.generateRhythm(melody);
      const composition = await generator.adaptStyle(style, melody, harmony, rhythm);

      const harmonyNotes = harmony.split(/\s+/).flatMap((chord) => chord.split("-"));
      const allFreqs = [...noteToFrequencies(melody.split(/\s+/)), ...noteToFrequencies(harmonyNotes)];
      if (allFreqs.length === 0) {
        res.status(422).json({ error: "The model answered without any notes I can play. Please try again.", melody });
        return;
      }
      res.json({
        melody,
        harmony,
        rhythm,
        composition,
        seconds: allFreqs.length * 0.5,
        wav: generateWavBytesFromNotesFreq(allFreqs).toString("base64"),
        midi: notesToMidiBytes(melody, harmony, rhythm).toString("base64"),
      });
    } catch (err) {
      console.error(err);
      res.status(502).json({ error: "The model call failed. Check the key and the model name." });
    }
  });
  return app;
}
