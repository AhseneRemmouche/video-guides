"""Claude stand-in for the Week 6 finale: a FEW-SHOT baseline instead of fine-tuning.

The course fine-tunes gpt-4o-mini through OpenAI's fine-tuning API (JSONL upload,
fine_tuning.jobs.create, then call the ft: model). Claude has NO public fine-tuning
API, so the closest thing you can do with an Anthropic key is few-shot prompting:
put a handful of training examples in the prompt as earlier user/assistant turns
(the same rows you would have written to the JSONL file) and then ask for the price.
The real fine-tuning route in this course is the open-source QLoRA path in Week 7.

Runs on the same first 20 test items as frontier_eval_claude.py, so the two Average
Absolute Errors are comparable. Needs ANTHROPIC_API_KEY in .env (20 short Haiku calls).
"""

import os
import re

import anthropic
import pandas as pd
from dotenv import load_dotenv

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(os.path.dirname(HERE), "data")

load_dotenv(override=True)

MODEL = os.environ.get("CLAUDE_MODEL", "claude-haiku-5-5")
N_ITEMS = 20      # test items to price (same as frontier_eval_claude.py)
N_EXAMPLES = 12   # training examples shown in the prompt (the "few shots")

SYSTEM = "You estimate prices of items. Reply only with the price, no explanation."

claude = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY


def user_prompt(description: str) -> str:
    return f"How much does this cost?\n\n{description}"


def example_messages(train: pd.DataFrame) -> list[dict]:
    """The few-shot examples: one user/assistant pair per training row.

    These are the same pairs the fine-tuning JSONL would hold, minus the system
    message (Claude takes the system prompt as a separate argument)."""
    messages = []
    for _, row in train.iterrows():
        messages.append({"role": "user", "content": user_prompt(row["description"])})
        messages.append({"role": "assistant", "content": f"Price is ${row['price']:.2f}"})
    return messages


def parse_price(text: str) -> float:
    """Pull the first number out of the model's reply."""
    cleaned = text.replace(",", "").replace("$", "")
    match = re.search(r"\d+(?:\.\d+)?", cleaned)
    return float(match.group()) if match else 0.0


def few_shot_price(examples: list[dict], description: str) -> float:
    response = claude.messages.create(
        model=MODEL,
        max_tokens=1000,  # room for a short thinking step before the number
        system=SYSTEM,
        messages=examples + [{"role": "user", "content": user_prompt(description)}],
    )
    return parse_price(next(b.text for b in response.content if b.type == "text"))


def main():
    train = pd.read_csv(os.path.join(DATA_DIR, "train.csv"))
    preds_path = os.path.join(DATA_DIR, "baseline_preds.csv")
    if not os.path.exists(preds_path):
        raise SystemExit("Run make_data.py and baselines.py first.")
    test = pd.read_csv(preds_path).head(N_ITEMS)

    # A fixed random sample of training rows, so every run uses the same examples.
    shots = train.sample(n=N_EXAMPLES, random_state=42)
    examples = example_messages(shots)

    print("Claude has no public fine-tuning API: this is the FEW-SHOT baseline instead.")
    print(f"Model: {MODEL}   examples in the prompt: {N_EXAMPLES}   test items: {len(test)}\n")

    errors = []
    for _, row in test.iterrows():
        actual = float(row["actual"])
        guess = few_shot_price(examples, row["description"])
        errors.append(abs(guess - actual))
        print(f"  actual=${actual:8.2f}  few-shot=${guess:8.2f}  err=${errors[-1]:7.2f}   {row['description'][:50]}")

    mae = sum(errors) / len(errors)
    rf_mae = sum(abs(test["rf_pred"] - test["actual"])) / len(test)
    print("\n" + "-" * 56)
    print(f"Claude few-shot ({MODEL}) Average Absolute Error over {len(test)} items: ${mae:.2f}")
    print(f"RandomForest baseline on the SAME {len(test)} items:           ${rf_mae:.2f}")
    print("-" * 56)
    print("\nFor real fine-tuning (changing the model's weights), see Week 7: QLoRA on an")
    print("open-source model. Few-shot only changes the prompt, not the model.")


if __name__ == "__main__":
    main()
