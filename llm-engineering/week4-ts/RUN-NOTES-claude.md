# Run notes: Claude edition (2026-12-15)

## What was added

- `src/optimize_claude.ts`: `optimizePython(python, "opus" | "claude")`, Claude Opus
  (`claude-opus-5-5`) in the GPT-4o slot, Claude Sonnet (`claude-sonnet-5-5`) in place
  of the retired `claude-3-5-sonnet-20240620`. Only `ANTHROPIC_API_KEY` is needed.
- `server/index_claude.ts`: the same `POST /api/optimize` API for those two models;
  serves the built Claude page from `web/dist-claude` ("/" -> `index_claude.html`).
- `web/index_claude.html`, `web/src/main_claude.tsx`, `web/src/App_claude.tsx`,
  `web/vite.claude.config.ts`: the page with a "Claude Opus / Claude Sonnet" dropdown.
- `package.json` is **unchanged** (`@anthropic-ai/sdk` was already a dependency); the
  Claude files run with `npx tsx ...` / `npx vite --config web/vite.claude.config.ts`.
- `.env.example`: a comment that the Claude edition only needs `ANTHROPIC_API_KEY`.
  Gemini is not used (no image or audio step in Week 4).

## What ran

1. `npm install`, then `npx tsc --noEmit -p tsconfig.json`: no errors (the new files
   are under `src`, `server`, `web/src`). `web/vite.claude.config.ts` type-checked
   separately with the same options: no errors.
2. `npx vite build --config web/vite.claude.config.ts`: built
   `web/dist-claude/index_claude.html` + assets (deleted again afterwards).
3. `node --env-file=<keys file> node_modules/tsx/dist/cli.mjs src/optimize_claude.ts opus`:
   Claude Opus streamed a complete C++ port of the pi program (blocked division loop,
   `std::chrono` timing, `printf("%.12f")`). No thinking text leaked into the output.
4. Server end-to-end on a spare port: `GET /` returned the Claude page;
   `POST /api/optimize` with `model: "gpt-4o"` returned the 400 JSON error
   ("Body must include model 'opus' or 'claude'"); with `model: "claude"` (Sonnet) it
   streamed C++ that replaces a summing loop with `n * (n + 1) / 2`.

## Limits changed after the runs

- The runs above used `max_tokens: 2000`. Afterwards it was raised to 8000 (a low limit
  can be spent entirely on thinking and leave no text). Type-checked again; not re-run.

## Not run

- No C++ compiler on this machine, so the generated C++ was not compiled or timed.
- The React page was not clicked through in a browser (the API it calls was tested
  with curl, and the page builds).
- The course-port files shown only on the Day 3/4 pages (`day3_*_claude.ts`,
  `day4_ui_claude.ts`) are not in this project; they were type-checked in a scratch
  folder against `@anthropic-ai/sdk` (and `@huggingface/inference` for day4): no errors.

## Note

- `npm install` rewrote `package-lock.json` (same `package.json`); `node_modules` and
  `web/dist-claude` were removed after the checks to leave the folder as it was.
