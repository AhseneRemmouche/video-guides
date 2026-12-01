"""Topic 1: Chain-of-Thought, ReAct and systematic prompt refinement.

Run:  uv run python src/reasoning.py
"""
import json
import re

from pydantic import BaseModel, ValidationError

from llm import ask, chat

# A tiny "retail analytics" dataset the agent can look things up in.
SALES = {
    "north": {"units": 1200, "price": 25.0, "returns": 60},
    "south": {"units": 900, "price": 30.0, "returns": 18},
    "west": {"units": 1500, "price": 20.0, "returns": 150},
}

QUESTION = (
    "Which region earned the most net revenue? Net revenue = (units - returns) x price. "
    "Data: north 1200 units, 60 returns, $25; south 900 units, 18 returns, $30; "
    "west 1500 units, 150 returns, $20."
)


# ---------------------------------------------------------------- 1. Chain-of-Thought
def chain_of_thought_demo() -> None:
    direct = ask(QUESTION + "\nAnswer with the region name only.")
    cot = ask(
        QUESTION
        + "\nThink step by step. For each region, write the calculation on its own line."
        + " Then write the final line as: ANSWER: <region>"
    )
    print("=== Direct answer ===\n", direct.strip())
    print("\n=== Chain-of-Thought answer ===\n", cot.strip())
    # The right answer, computed in plain Python so we can check the model:
    best = max(SALES, key=lambda r: (SALES[r]["units"] - SALES[r]["returns"]) * SALES[r]["price"])
    print("\n(check in Python: the correct region is", best + ")")


# ---------------------------------------------------------------- 2. ReAct
def lookup_sales(region: str) -> str:
    data = SALES.get(region.strip().lower())
    return json.dumps(data) if data else f"No data for region '{region}'."


def calculate(expression: str) -> str:
    # Only digits, spaces and + - * / ( ) . are allowed, so eval cannot run code.
    if not re.fullmatch(r"[\d\s+\-*/().]+", expression):
        return "Error: only arithmetic is allowed."
    return str(eval(expression))


TOOLS = {"lookup_sales": lookup_sales, "calculate": calculate}

REACT_SYSTEM = """You answer questions by reasoning and acting in a loop.
Each turn, write exactly these two lines and then STOP:
Thought: <what you need to do next>
Action: <tool>[<input>]

Tools:
- lookup_sales[region]  returns units, price and returns for north, south or west
- calculate[expression] evaluates arithmetic such as (1200-60)*25

After you write an Action, I will reply with "Observation: <result>".
When you know the answer, write:
Thought: I have the answer.
Final Answer: <answer>"""

ACTION_RE = re.compile(r"Action:\s*(\w+)\[(.*?)\]")


def react(question: str, max_steps: int = 12) -> str:
    messages = [
        {"role": "system", "content": REACT_SYSTEM},
        {"role": "user", "content": question},
    ]
    for step in range(1, max_steps + 1):
        reply = chat(messages, stop=["Observation:"])
        print(f"--- step {step} ---\n{reply.strip()}")
        messages.append({"role": "assistant", "content": reply})
        if "Final Answer:" in reply:
            return reply.split("Final Answer:")[-1].strip()
        match = ACTION_RE.search(reply)
        if not match:
            observation = "Use the format Action: tool[input]."
        else:
            name, arg = match.group(1), match.group(2)
            tool = TOOLS.get(name)
            observation = tool(arg) if tool else f"Unknown tool '{name}'."
        print(f"Observation: {observation}")
        messages.append({"role": "user", "content": f"Observation: {observation}"})
    return "Stopped: too many steps."


# ---------------------------------------------------------------- 3. Prompt refinement
class DietReport(BaseModel):
    dish: str
    calories_estimate: int
    vegetarian: bool
    allergens: list[str]
    swap_suggestion: str


RECIPE = "Pancakes: 2 eggs, 200 g wheat flour, 300 ml milk, 1 tbsp butter, maple syrup."

# Each version changes ONE component (role, task, context, examples, output format).
PROMPTS = {
    "v1 bare task": "Analyze this recipe: {recipe}",
    "v2 + role": "You are a registered dietitian. Analyze this recipe: {recipe}",
    "v3 + output format": (
        "You are a registered dietitian. Analyze this recipe and reply ONLY with JSON "
        "with keys dish, calories_estimate, vegetarian, allergens, swap_suggestion.\n"
        "Recipe: {recipe}"
    ),
    "v4 + context + example": (
        "You are a registered dietitian advising a client who is allergic to gluten.\n"
        "Analyze the recipe and reply ONLY with JSON in exactly this shape:\n"
        '{{"dish": "Omelette", "calories_estimate": 320, "vegetarian": true, '
        '"allergens": ["eggs", "milk"], "swap_suggestion": "Use olive oil instead of butter"}}\n'
        "allergens lists every common allergen present (gluten, eggs, milk, nuts, soy...). "
        "calories_estimate is a whole number for the full recipe. "
        "swap_suggestion must address the client's gluten allergy.\n"
        "Recipe: {recipe}"
    ),
}


def refinement_demo() -> None:
    for name, template in PROMPTS.items():
        reply = ask(template.format(recipe=RECIPE))
        try:
            report = DietReport.model_validate_json(reply.strip().strip("`").removeprefix("json"))
            names = " ".join(report.allergens).lower()
            verdict = f"VALID  gluten flagged={'gluten' in names or 'wheat' in names}"
        except ValidationError:
            verdict = "INVALID (not the JSON shape we need)"
        print(f"\n=== {name} -> {verdict}\n{reply.strip()[:300]}")


if __name__ == "__main__":
    print("\n########## 1. Chain-of-Thought ##########")
    chain_of_thought_demo()
    print("\n########## 2. ReAct ##########")
    answer = react("Which region has the highest net revenue, (units - returns) x price?")
    print("\nFINAL:", answer)
    print("\n########## 3. Prompt refinement ##########")
    refinement_demo()
