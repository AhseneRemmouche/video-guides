"""Compose one piece from the command line and save it as out/song.wav and out/song.mid.

    uv run python scripts/compose.py "a calm piano lullaby" --style Sad --fake   # no key, canned answers
    uv run python scripts/compose.py "a calm piano lullaby" --style Sad          # Groq (or Claude with LLM_PROVIDER=claude)
"""
import argparse
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))

from dotenv import load_dotenv

from app.main import MusicLLM
from app.utils import generate_wav_bytes_from_notes_freq, note_to_frequencies, notes_to_midi_bytes

CANNED = [
    "C4 D4 E4 G4 A4 G4 E4 D4",
    "C4-E4-G4 G3-B3-D4 A3-C4-E4 F3-A3-C4",
    "1.0 0.5 0.5 1.0 1.0 0.5 0.5 2.0",
    "A slow, gentle piece in C major: a stepwise melody over C, G, Am and F.",
]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("prompt")
    parser.add_argument("--style", default="Happy")
    parser.add_argument("--fake", action="store_true", help="use canned answers instead of a real model")
    parser.add_argument("--out", default="out")
    args = parser.parse_args()

    load_dotenv()
    sys.stdout.reconfigure(encoding="utf-8")  # model answers may contain symbols such as arrows
    llm = None
    if args.fake:
        from langchain_core.language_models.fake_chat_models import FakeListChatModel
        llm = FakeListChatModel(responses=CANNED)
    generator = MusicLLM(llm=llm)

    melody = generator.generate_melody(args.prompt)
    harmony = generator.generate_harmony(melody)
    rhythm = generator.generate_rythm(melody)
    composition = generator.adapt_style(args.style, melody, harmony, rhythm)

    harmony_notes = [n for chord in harmony.split() for n in chord.split("-")]
    freqs = note_to_frequencies(melody.split()) + note_to_frequencies(harmony_notes)

    out = pathlib.Path(args.out)
    out.mkdir(exist_ok=True)
    wav = generate_wav_bytes_from_notes_freq(freqs)
    (out / "song.wav").write_bytes(wav)
    (out / "song.mid").write_bytes(notes_to_midi_bytes(melody, harmony, rhythm))

    print("melody     :", melody)
    print("harmony    :", harmony)
    print("rhythm     :", rhythm)
    print("composition:", composition)
    print(f"wrote {out / 'song.wav'} ({len(freqs)} notes, {len(freqs) * 0.5:.1f} s, {len(wav)} bytes) and {out / 'song.mid'}")


if __name__ == "__main__":
    main()
