import { Note } from "tonal";
import MidiWriter from "midi-writer-js";

const clean = (token: string) => token.replace(/[,.;:]+$/, "");

// "C4" -> 261.63; a note without octave counts as octave 4 (as in music21); anything else is skipped
export function noteToFrequencies(noteList: string[]): number[] {
  const freqs: number[] = [];
  for (const raw of noteList) {
    const note = Note.get(clean(raw));
    if (note.empty) continue;
    const freq = Note.freq(note.oct === undefined ? note.pc + "4" : note.name);
    if (freq) freqs.push(freq);
  }
  return freqs;
}

// One sine wave of secondsPerNote per frequency, one after another, as a 32-bit float WAV
export function generateWavBytesFromNotesFreq(notesFreq: number[], secondsPerNote = 0.5): Buffer {
  if (notesFreq.length === 0) throw new Error("No valid notes to play");
  const sampleRate = 44100;
  const perNote = Math.round(sampleRate * secondsPerNote);
  const samples = new Float32Array(perNote * notesFreq.length);
  notesFreq.forEach((freq, n) => {
    for (let i = 0; i < perNote; i++) {
      samples[n * perNote + i] = Math.sin((2 * Math.PI * freq * i) / sampleRate);
    }
  });
  const data = Buffer.from(samples.buffer);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // size of the fmt chunk
  header.writeUInt16LE(3, 20); // 3 = IEEE float samples
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 4, 28); // bytes per second
  header.writeUInt16LE(4, 32); // bytes per sample frame
  header.writeUInt16LE(32, 34); // bits per sample
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function beats(rhythmText: string): number[] {
  const list = rhythmText
    .split(/\s+/)
    .map((t) => Number(clean(t)))
    .filter((v) => Number.isFinite(v) && v > 0 && v <= 8);
  return list.length ? list : [1];
}

// Not in the video: a MIDI file that also uses the rhythm and plays the chords together
export function notesToMidiBytes(melodyText: string, harmonyText: string, rhythmText: string, bpm = 90): Buffer {
  const ticks = (b: number) => `T${Math.round(b * 128)}`; // 128 ticks per beat
  const lengths = beats(rhythmText);
  const tune = new MidiWriter.Track();
  tune.setTempo(bpm);
  let count = 0;
  melodyText.split(/\s+/).filter(Boolean).forEach((token, i) => {
    const note = Note.get(clean(token));
    if (note.empty) return;
    const name = note.oct === undefined ? note.pc + "4" : note.name;
    tune.addEvent(new MidiWriter.NoteEvent({ pitch: [name], duration: ticks(lengths[i % lengths.length]) }));
    count++;
  });
  const chords = new MidiWriter.Track();
  for (const token of harmonyText.split(/\s+/).filter(Boolean)) {
    const names = clean(token).split("-").map((n) => Note.get(n)).filter((n) => !n.empty && n.oct !== undefined);
    if (names.length < 2) continue;
    chords.addEvent(new MidiWriter.NoteEvent({ pitch: names.map((n) => n.name), duration: ticks(2) }));
    count++;
  }
  if (count === 0) throw new Error("No valid notes to write");
  return Buffer.from(new MidiWriter.Writer([tune, chords]).buildFile());
}
