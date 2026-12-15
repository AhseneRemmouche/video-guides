"""Claude price estimation, in the shape of Week 6 "day 4" frontier eval.

Same pipeline as frontier_eval.py, but the estimator is a real frontier model:
Claude Haiku through the Anthropic SDK (no OpenAI key, no local Ollama). This is
the ZERO-SHOT version: the model sees only the description. finetune_note_claude.py
runs the FEW-SHOT version (training examples in the prompt) on the same items,
so you can compare the two Average Absolute Errors.
Needs ANTHROPIC_API_KEY in .env. 20 items = 20 short Haiku calls (a few cents).
"""

import os
import re

import anthropic
import pandas as pd
from dotenv import load_dotenv

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(os.path.dirname(HERE), "data")

load_dotenv(override=True)

MODEL = os.environ.get("CLAUDE_MODEL", "claude-haiku-5-5")  # stands in for gpt-4o-mini

N_ITEMS = 20

claude = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY


def messages_for(description: str):
    message = (
        "Estimate the price in US dollars of this product. "
        "Respond with just the price as a number, no explanation and no currency symbol.\n\n"
        f"{description}"
    )
    return [{"role": "user", "content": message}]


def parse_price(text: str) -> float:
    """Pull the first number out of the model's reply."""
    if text is None:
        return 0.0
    cleaned = text.replace(",", "").replace("$", "")
    match = re.search(r"\d+(?:\.\d+)?", cleaned)
    return float(match.group()) if match else 0.0


def llm_price(description: str) -> float:
    # No temperature (current Claude models reject it). max_tokens is required and must leave
    # room: Haiku may think briefly before it answers, and thinking counts toward the limit.
    response = claude.messages.create(
        model=MODEL,
        max_tokens=1000,
        messages=messages_for(description),
    )
    return parse_price(next(b.text for b in response.content if b.type == "text"))


def main():
    preds_path = os.path.join(DATA_DIR, "baseline_preds.csv")
    if not os.path.exists(preds_path):
        raise SystemExit("Run baselines.py first (needs data/baseline_preds.csv).")

    df = pd.read_csv(preds_path).head(N_ITEMS).reset_index(drop=True)

    print(f"Claude model: {MODEL}  (zero-shot)")
    print(f"Estimating prices for {len(df)} test items...\n")

    abs_errors = []
    rf_abs_errors = []
    for _, row in df.iterrows():
        actual = float(row["actual"])
        try:
            guess = llm_price(row["description"])
            err = abs(guess - actual)
        except Exception as exc:  # pragma: no cover - network/runtime guard
            guess = float("nan")
            err = float("nan")
            print(f"  [error calling model: {exc}]")
        abs_errors.append(err)
        rf_abs_errors.append(abs(float(row["rf_pred"]) - actual))

        desc = row["description"]
        if len(desc) > 54:
            desc = desc[:51] + "..."
        print(f"  actual=${actual:8.2f}  llm=${guess:8.2f}  err=${err:7.2f}   {desc}")

    valid = [e for e in abs_errors if e == e]  # drop NaNs
    llm_mae = sum(valid) / len(valid) if valid else float("nan")
    rf_mae = sum(rf_abs_errors) / len(rf_abs_errors)

    print("\n" + "-" * 56)
    print(f"Claude zero-shot ({MODEL}) Average Absolute Error over {len(valid)} items: ${llm_mae:.2f}")
    print(f"RandomForest baseline on the SAME {len(df)} items:            ${rf_mae:.2f}")
    print("-" * 56)

    scores_path = os.path.join(DATA_DIR, "baseline_scores.csv")
    if os.path.exists(scores_path):
        print("\nFull baseline leaderboard (whole test set):")
        scores = pd.read_csv(scores_path).sort_values("avg_abs_error")
        for _, r in scores.iterrows():
            print(f"  ${r['avg_abs_error']:8.2f}   {r['model']}")
        print(f"  ${llm_mae:8.2f}   Claude zero-shot {MODEL} (first {len(df)} items only)")

    print(
        "\nNote: the prices are SYNTHETIC (made up by make_data.py), so a model that "
        "knows real prices\nhas no special advantage; the baselines learned the synthetic rules."
    )


if __name__ == "__main__":
    main()
