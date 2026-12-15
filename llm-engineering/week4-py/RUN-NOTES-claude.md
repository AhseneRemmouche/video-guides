# Run notes: Claude edition (2026-12-15)

## What was added

- `src/optimize_claude.py`: sibling of `src/optimize.py` (which uses local Ollama
  through the OpenAI client). Same prompt, streaming and fence clean-up; the model
  is Claude via the `anthropic` SDK. Default `claude-sonnet-5-5`; override with
  `CLAUDE_OPTIMIZE_MODEL` (e.g. `claude-opus-5-5`, `claude-haiku-5-5`).
- `pyproject.toml`: `anthropic` added (lock updated with `UV_NATIVE_TLS=1 uv lock`).
- `.env.example`: `ANTHROPIC_API_KEY=` plus a commented `CLAUDE_OPTIMIZE_MODEL`.
- Gemini is not used: Week 4 has no image or audio step.

## What ran

1. `uv run --env-file <keys file> python src/optimize_claude.py`
   - Model `claude-sonnet-5-5`, one streamed call. Output saved in
     `out/optimize_claude.txt`.
   - Result: valid-looking C++ that replaces the loop with the closed form
     `n * (n + 1) / 2` on `std::uint64_t` (a real algorithmic speed-up, the same
     kind of rewrite the course praises Claude for). The fences were stripped
     correctly in the "Cleaned C++" section.
2. A one-off check (not a project file) of `claude-opus-5-5` with the course's pi
   program and `max_tokens=2000`: the reply had a `thinking` block then a `text`
   block, `stop_reason=end_turn`, 672 output tokens. So 2000 tokens is enough for
   Opus on this task and `text_stream` yields only the C++.

## Limits changed after the runs

- The runs above used `max_tokens=4000` (script) and 2000 (Opus check). Afterwards all
  Claude code-generation calls were raised to `max_tokens=8000`, because a low limit can be
  spent entirely on thinking and leave no text (seen with claude-haiku-5-5 by another
  agent). Not re-run after that change; it only raises the ceiling.

## Not run

- **Compiling and timing the C++**: there is no C++ compiler (g++/clang++) on this
  machine, so no speed comparison was made. `compile_note.py` explains the commands.
- `compile_note.py` has no Claude sibling: it calls no model.

## Machine-specific note

- This machine sets `SSLKEYLOGFILE`; runs were made with it removed
  (`env -u SSLKEYLOGFILE ...`) because it crashes google-genai in the Week 3 project.
  The anthropic client works either way.
