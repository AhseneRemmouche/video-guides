import { test } from "node:test";
import assert from "node:assert/strict";
import { generateWavBytesFromNotesFreq, noteToFrequencies, notesToMidiBytes } from "../src/utils.ts";

const r2 = (xs: number[]) => xs.map((x) => Math.round(x * 100) / 100);

test("known frequencies", () => {
  assert.deepEqual(r2(noteToFrequencies(["A4", "C4", "C#5", "Bb4"])), [440, 261.63, 554.37, 466.16]);
});

test("prose is mostly skipped, a note without octave is octave 4", () => {
  assert.deepEqual(r2(noteToFrequencies("Here is a melody: C4, D4".split(" "))), [440, 261.63, 293.66]);
  assert.deepEqual(r2(noteToFrequencies(["E"])), [329.63]);
});

test("wav: header and half a second per note", () => {
  const wav = generateWavBytesFromNotesFreq([261.63, 329.63, 392]);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  assert.equal(wav.readUInt16LE(20), 3); // float
  assert.equal(wav.readUInt32LE(24), 44100);
  assert.equal(wav.readUInt32LE(40), 3 * 22050 * 4);
});

test("no notes gives a clear error", () => {
  assert.throws(() => generateWavBytesFromNotesFreq([]), /No valid notes/);
});

test("midi file starts with MThd and has two tracks", () => {
  const midi = notesToMidiBytes("C4 D4 E4", "C4-E4-G4 F4-A4-C5", "1.0 0.5 2.0");
  assert.equal(midi.toString("ascii", 0, 4), "MThd");
  assert.equal(midi.readUInt16BE(10), 2);
});
