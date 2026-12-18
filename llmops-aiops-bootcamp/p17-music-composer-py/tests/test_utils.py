import io

import pytest
from scipy.io import wavfile

from app.utils import generate_wav_bytes_from_notes_freq, note_to_frequencies, notes_to_midi_bytes


def test_known_frequencies():
    assert [round(f, 2) for f in note_to_frequencies(["A4", "C4", "C#5", "Bb4"])] == [440.0, 261.63, 554.37, 466.16]


def test_prose_is_mostly_skipped():
    # "Here", "is", "melody:" are skipped; the article "a" is a valid note name (A4)
    freqs = note_to_frequencies("Here is a melody: C4, D4".split())
    assert [round(f, 2) for f in freqs] == [440.0, 261.63, 293.66]


def test_note_without_octave_is_valid():
    assert round(note_to_frequencies(["E"])[0], 2) == 329.63


def test_wav_has_half_a_second_per_note():
    wav = generate_wav_bytes_from_notes_freq([261.63, 329.63, 392.0])
    rate, data = wavfile.read(io.BytesIO(wav))
    assert rate == 44100 and data.dtype.name == "float32"
    assert len(data) == 3 * 22050
    assert -1.0 <= data.min() and data.max() <= 1.0


def test_empty_list_raises_clear_error():
    with pytest.raises(ValueError, match="No valid notes"):
        generate_wav_bytes_from_notes_freq([])


def test_midi_uses_rhythm_and_chords():
    import music21
    data = notes_to_midi_bytes("C4 D4 E4", "C4-E4-G4 F4-A4-C5", "1.0 0.5 2.0")
    assert data[:4] == b"MThd"
    mf = music21.midi.MidiFile()
    mf.readstr(data)
    score = music21.midi.translate.midiFileToStream(mf)
    tune, chords = score.parts[0], score.parts[1]
    assert [n.quarterLength for n in tune.flatten().notes] == [1.0, 0.5, 2.0]
    assert [len(c.pitches) for c in chords.recurse().getElementsByClass("Chord")] == [3, 3]
