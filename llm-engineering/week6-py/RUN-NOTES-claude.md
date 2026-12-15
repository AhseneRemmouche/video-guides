# Run notes - Claude version (2026-12-15)

Ran with anthropic 2.21, model `claude-haiku-5-5`, key loaded from an env file for the run only
(`uv run --env-file <file> python ...`); no key is stored in this project.

| Script | What it does | Result (same first 20 synthetic test items) |
|---|---|---|
| `src/frontier_eval_claude.py` | zero-shot: description only | Average Absolute Error **$211.02** |
| `src/finetune_note_claude.py` | few-shot: 12 training rows in the prompt | Average Absolute Error **$164.85** |
| (for comparison) RandomForest baseline | trained on the data | **$36.66** on the same 20 items |

Full outputs: `out/frontier_eval_claude.out`, `out/finetune_note_claude.out`.

Honest reading:
- The prices are synthetic (made by `make_data.py` from category/brand/size rules), so real-world
  price knowledge helps little; the trained baselines win by a wide margin.
- Few-shot improved the error by about 22%, but the model often copied an example's price
  ($287.43 appears 6 times), and it badly under-priced the laptops (no laptop among the examples).
- One run each, 20 items, Claude has no seed/temperature control here, so numbers will vary run to run.
- Claude has no public fine-tuning API, so the course's OpenAI fine-tuning job was not reproduced;
  the few-shot run is the substitute. Real fine-tuning in the course = Week 7 QLoRA.

Gotcha found: with `max_tokens=50` Haiku sometimes spent all tokens on a (hidden) thinking block and
returned no text (12 of 20 calls failed). `max_tokens=1000` fixed it; both scripts use 1000.
