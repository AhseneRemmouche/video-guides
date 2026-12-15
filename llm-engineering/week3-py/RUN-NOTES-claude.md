# Run notes: Claude + Gemini edition (2026-12-15)

## What was added

- `src/minutes_note_claude.py`: sibling of `src/minutes_note.py`. Its GPU code uses
  Gemini speech-to-text instead of OpenAI Whisper; Llama 3.1 is unchanged. With an
  audio file argument it runs Gemini transcription + a Claude Haiku stand-in for Llama.
- `pyproject.toml`: `anthropic`, `google-genai`, `python-dotenv` (lock updated with
  `UV_NATIVE_TLS=1 uv lock`).
- `.env.example`: empty `ANTHROPIC_API_KEY=` and `GOOGLE_API_KEY=` lines.

## What ran

1. `uv run python src/minutes_note_claude.py` (no argument): prints the note and the
   GPU code. Output saved in `out/minutes_note_claude.txt`. The embedded GPU code
   parses (`ast.parse` -> "GPU code: syntax OK").
2. `uv run --env-file <keys file> python src/minutes_note_claude.py meeting.wav`:
   - The audio was a 27-second WAV generated locally with Windows text-to-speech
     (System.Speech) reading a short made-up council meeting.
   - **Gemini `gemini-3.5-flash-lite` transcript: correct word for word** (it even
     normalised "fifteenth" to "15th" and "three to zero" to "3-0").
   - **Claude `claude-haiku-5-5`** then wrote markdown minutes with a summary table,
     discussion points, takeaways and an action-item table (owner "Councilor Gomez",
     due "By Friday"). It flagged facts missing from the transcript (location, year)
     instead of inventing them.

## Limit changed after the run

- The Claude minutes call ran with `max_tokens=1000`; it was then raised to 2000 so
  thinking can never use up the whole budget. The reply is read with
  `next(b.text for b in response.content if b.type == "text")`. Not re-run.

## Not run

- The Llama 3.1 8B 4-bit step: needs a CUDA GPU (bitsandbytes) and a gated model.
  No GPU on this machine. Run that part in Colab (T4).

## Machine-specific issue (not in the code)

- On this machine the environment variable `SSLKEYLOGFILE` is set. With it, the
  google-genai client crashes the Python process with
  `OPENSSL_Uplink ... no OPENSSL_Applink`. Running with the variable removed
  (`env -u SSLKEYLOGFILE uv run ...`) fixed it. The anthropic client was not affected.
  This is a local setup quirk, so the project code has no workaround for it.
