"""Topic 6: evaluating an agent at three levels.

  response   - is the final answer right?           (rule check + LLM judge)
  step       - is each single tool call well-formed? (right tool, valid arguments)
  trajectory - did it take the expected path?        (tool sequence vs. the reference)
  + system   - how long and how many model calls did it take?

Run:  uv run python src/evaluate.py
"""
import json
import time

from llm import MODEL, ask_json, client

# ---------------------------------------------------------------- the agent under test
STOCK = {"laptop": 4, "chair": 0, "desk": 7}
PRICES = {"laptop": 1200, "chair": 120, "desk": 300}


def check_stock(item: str) -> str:
    return json.dumps({"item": item, "in_stock": STOCK.get(item.lower(), 0)})


def get_price(item: str) -> str:
    price = PRICES.get(item.lower())
    return json.dumps({"item": item, "price": price}) if price else json.dumps({"error": "unknown item"})


TOOL_FUNCS = {"check_stock": check_stock, "get_price": get_price}
TOOLS = [
    {"type": "function", "function": {
        "name": name, "description": desc,
        "parameters": {"type": "object", "properties": {"item": {"type": "string"}}, "required": ["item"]},
    }}
    for name, desc in [("check_stock", "How many units of an item are in stock."),
                       ("get_price", "The price of one unit of an item, in euros.")]
]


def run_agent(question: str, max_turns: int = 6) -> dict:
    """Run the tool-calling agent and RECORD everything it does (the trajectory)."""
    messages = [{"role": "system", "content": "You are a shop assistant. Use the tools to look up facts."},
                {"role": "user", "content": question}]
    steps, calls, start = [], 0, time.perf_counter()
    for _ in range(max_turns):
        calls += 1
        msg = client.chat.completions.create(
            model=MODEL, messages=messages, tools=TOOLS, temperature=0).choices[0].message
        if not msg.tool_calls:
            return {"answer": msg.content or "", "steps": steps, "llm_calls": calls,
                    "seconds": round(time.perf_counter() - start, 1)}
        messages.append(msg)
        for tc in msg.tool_calls:
            try:
                args = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                args = None
            func = TOOL_FUNCS.get(tc.function.name)
            ok = func and isinstance(args, dict) and isinstance(args.get("item"), str)
            # Run the tool with the one argument it accepts. Extra or missing arguments
            # do not crash the harness; eval_steps() marks such calls as bad steps.
            result = func(args["item"]) if ok else "invalid call"
            steps.append({"tool": tc.function.name, "args": args, "result": result})
            messages.append({"role": "tool", "tool_call_id": tc.id, "content": result})
    return {"answer": "(ran out of turns)", "steps": steps, "llm_calls": calls,
            "seconds": round(time.perf_counter() - start, 1)}


# ---------------------------------------------------------------- the test set
CASES = [
    {"question": "Is the laptop in stock?", "must_contain": ["4"],
     "expected_tools": ["check_stock"]},
    {"question": "How much do 2 desks cost in total?", "must_contain": ["600"],
     "expected_tools": ["get_price"]},
    {"question": "Can I buy a chair today, and what does it cost?", "must_contain": ["120"],
     "expected_tools": ["check_stock", "get_price"]},
]


# ---------------------------------------------------------------- the three levels
def eval_response(case: dict, answer: str) -> dict:
    rule = all(word in answer for word in case["must_contain"])
    judge = ask_json(
        f"Question: {case['question']}\nAgent answer: {answer}\n"
        f"The correct answer must mention: {case['must_contain']}.\n"
        'Is the agent answer correct and helpful? Reply as JSON {"pass": true or false, "reason": "..."}')
    return {"rule_pass": rule, "judge_pass": bool(judge.get("pass")), "judge_reason": judge.get("reason")}


def eval_steps(steps: list[dict]) -> float:
    """Share of tool calls that used a real tool with exactly one valid 'item' argument."""
    if not steps:
        return 0.0
    good = [s for s in steps if s["tool"] in TOOL_FUNCS and isinstance(s["args"], dict)
            and set(s["args"]) == {"item"} and isinstance(s["args"]["item"], str)]
    return len(good) / len(steps)


def eval_trajectory(case: dict, steps: list[dict]) -> dict:
    used = [s["tool"] for s in steps]
    expected = case["expected_tools"]
    return {
        "exact_match": used == expected,                       # same tools, same order
        "covers_expected": all(t in used for t in expected),   # every needed tool was used
        "extra_calls": max(0, len(used) - len(expected)),       # wasted steps
        "used": used,
    }


if __name__ == "__main__":
    totals = {"response": 0, "trajectory": 0}
    for case in CASES:
        run = run_agent(case["question"])
        response = eval_response(case, run["answer"])
        trajectory = eval_trajectory(case, run["steps"])
        step_score = eval_steps(run["steps"])
        totals["response"] += response["rule_pass"] and response["judge_pass"]
        totals["trajectory"] += trajectory["covers_expected"]
        print(f"\nQ: {case['question']}\nA: {run['answer'].strip()[:200]}")
        print(f"  response:   {response}")
        print(f"  step score: {step_score:.0%}")
        print(f"  trajectory: {trajectory}")
        print(f"  system:     {run['llm_calls']} model calls, {run['seconds']} s")
    n = len(CASES)
    print(f"\nSUMMARY  response pass {totals['response']}/{n}   trajectory pass {totals['trajectory']}/{n}")
