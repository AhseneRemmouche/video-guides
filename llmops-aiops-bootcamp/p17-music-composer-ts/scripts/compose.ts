// npm run compose -- "a calm piano lullaby" Sad --fake   (no key, canned answers)
// npm run compose -- "a calm piano lullaby" Sad          (Groq, or Claude with LLM_PROVIDER=claude)
import { mkdirSync, writeFileSync } from "node:fs";
import { FakeListChatModel } from "@langchain/core/utils/testing";
import { MusicLLM } from "../src/musicLlm.ts";
import { generateWavBytesFromNotesFreq, noteToFrequencies, notesToMidiBytes } from "../src/utils.ts";

const CANNED = [
  "C4 D4 E4 G4 A4 G4 E4 D4",
  "C4-E4-G4 G3-B3-D4 A3-C4-E4 F3-A3-C4",
  "1.0 0.5 0.5 1.0 1.0 0.5 0.5 2.0",
  "A slow, gentle piece in C major: a stepwise melody over C, G, Am and F.",
];

const args = process.argv.slice(2);
const fake = args.includes("--fake");
const [prompt = "a calm piano lullaby", style = "Happy"] = args.filter((a) => !a.startsWith("--"));

const generator = fake ? new MusicLLM(new FakeListChatModel({ responses: CANNED })) : await MusicLLM.create();
const melody = await generator.generateMelody(prompt);
const harmony = await generator.generateHarmony(melody);
const rhythm = await generator.generateRhythm(melody);
const composition = await generator.adaptStyle(style, melody, harmony, rhythm);

const harmonyNotes = harmony.split(/\s+/).flatMap((c) => c.split("-"));
const freqs = [...noteToFrequencies(melody.split(/\s+/)), ...noteToFrequencies(harmonyNotes)];
const wav = generateWavBytesFromNotesFreq(freqs);
mkdirSync("out", { recursive: true });
writeFileSync("out/song.wav", wav);
writeFileSync("out/song.mid", notesToMidiBytes(melody, harmony, rhythm));

console.log("melody     :", melody);
console.log("harmony    :", harmony);
console.log("rhythm     :", rhythm);
console.log("composition:", composition);
console.log(`wrote out/song.wav (${freqs.length} notes, ${(freqs.length * 0.5).toFixed(1)} s, ${wav.length} bytes) and out/song.mid`);
