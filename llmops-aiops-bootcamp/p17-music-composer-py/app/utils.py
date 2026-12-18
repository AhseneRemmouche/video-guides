import io

import music21
import numpy as np
from scipy.io.wavfile import write as write_wav
from synthesizer import Synthesizer, Waveform


def note_to_frequencies(note_list):
    freqs = []
    for note_str in note_list:
        try:
            note = music21.note.Note(note_str.strip(",.;:"))
            freqs.append(note.pitch.frequency)
        except Exception:
            continue

    return freqs


def generate_wav_bytes_from_notes_freq(notes_freq, seconds_per_note=0.5):
    if not notes_freq:
        raise ValueError("No valid notes to play")
    synth = Synthesizer(osc1_waveform=Waveform.sine, osc1_volume=1.0, use_osc2=False)
    sample_rate = 44100

    audio = np.concatenate([synth.generate_constant_wave(freq, seconds_per_note) for freq in notes_freq])

    buffer = io.BytesIO()
    write_wav(buffer, sample_rate, audio.astype(np.float32))

    return buffer.getvalue()


# Not in the video: a MIDI file that also uses the rhythm and plays the chords together
def _beats(rhythm_text):
    beats = []
    for token in rhythm_text.split():
        try:
            value = float(token.rstrip(".,;:"))
        except ValueError:
            continue
        if 0 < value <= 8:
            beats.append(value)
    return beats or [1.0]


def notes_to_midi_bytes(melody_text, harmony_text, rhythm_text, bpm=90):
    beats = _beats(rhythm_text)
    tune = music21.stream.Part()
    tune.append(music21.tempo.MetronomeMark(number=bpm))
    for i, token in enumerate(melody_text.split()):
        try:
            note = music21.note.Note(token.strip(",.;:"))
        except Exception:
            continue
        note.quarterLength = beats[i % len(beats)]
        tune.append(note)

    chords = music21.stream.Part()
    for token in harmony_text.split():
        names = [n for n in token.strip(",.;:").split("-") if n]
        try:
            chord = music21.chord.Chord(names)
        except Exception:
            continue
        chord.quarterLength = 2.0
        chords.append(chord)

    if not tune.notes and not chords.notes:
        raise ValueError("No valid notes to write")
    score = music21.stream.Score([tune, chords])
    return music21.midi.translate.streamToMidiFile(score).writestr()
