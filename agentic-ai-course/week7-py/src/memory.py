"""Topic 5: long-term agent memory with three kinds of memory, kept in SQLite so
it survives between runs:

  semantic   = facts about the user ("is vegetarian", "lives in Lyon")
  episodic   = what happened in past sessions (a short summary of each)
  procedural = learned rules for HOW to behave ("keep answers under 3 lines")

Run twice:  uv run python src/memory.py session1
            uv run python src/memory.py session2
"""
import json
import math
import sqlite3
import sys
from datetime import date
from pathlib import Path

from pydantic import BaseModel

from llm import ask, ask_json, embed

DB = sqlite3.connect(Path(__file__).parent.parent / "memory.db")
DB.execute("CREATE TABLE IF NOT EXISTS semantic (fact TEXT, vector TEXT)")
DB.execute("CREATE TABLE IF NOT EXISTS episodic (day TEXT, summary TEXT)")
DB.execute("CREATE TABLE IF NOT EXISTS procedural (rule TEXT)")


class Extracted(BaseModel):
    facts: list[str]   # semantic: stable facts about the user
    rules: list[str]   # procedural: instructions about how to answer


# ---------------------------------------------------------------- write memories
def remember(conversation: str) -> None:
    data = Extracted.model_validate(ask_json(
        "From this conversation, extract (1) stable facts about the user and (2) rules the user "
        "gave about how the assistant should answer. Reply as JSON "
        '{"facts": ["..."], "rules": ["..."]}.\n\n' + conversation
    ))
    for fact, vector in zip(data.facts, embed(data.facts) if data.facts else []):
        DB.execute("INSERT INTO semantic VALUES (?, ?)", (fact, json.dumps(vector)))
    for rule in data.rules:
        DB.execute("INSERT INTO procedural VALUES (?)", (rule,))
    summary = ask("Summarize this conversation in one sentence:\n" + conversation)
    DB.execute("INSERT INTO episodic VALUES (?, ?)", (str(date.today()), summary.strip()))
    DB.commit()
    print("stored facts:", data.facts, "\nstored rules:", data.rules, "\nstored episode:", summary.strip())


# ---------------------------------------------------------------- read memories
def cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))


def recall(query: str, k: int = 3) -> dict:
    qv = embed([query])[0]
    facts = sorted(DB.execute("SELECT fact, vector FROM semantic").fetchall(),
                   key=lambda row: cosine(qv, json.loads(row[1])), reverse=True)[:k]
    return {
        "facts": [f for f, _ in facts],                     # most relevant facts only
        "episodes": [s for _, s in DB.execute(
            "SELECT day, summary FROM episodic ORDER BY rowid DESC LIMIT 2")],
        "rules": [r for (r,) in DB.execute("SELECT rule FROM procedural")],  # always applied
    }


def answer_with_memory(question: str) -> str:
    memory = recall(question)
    print("recalled:", json.dumps(memory, indent=2))
    system = (
        "You are a helpful cooking assistant.\n"
        f"What you know about the user: {memory['facts']}\n"
        f"Past sessions: {memory['episodes']}\n"
        f"Rules you must follow: {memory['rules']}"
    )
    return ask(question, system)


if __name__ == "__main__":
    step = sys.argv[1] if len(sys.argv) > 1 else "session1"
    if step == "session1":
        remember(
            "User: Hi, I'm Sam. I'm vegetarian and I'm allergic to peanuts.\n"
            "Assistant: Nice to meet you, Sam!\n"
            "User: I live in Lyon and I usually cook for two people.\n"
            "User: Please always keep your answers short, at most 3 bullet points.\n"
            "Assistant: Got it."
        )
    elif step == "session2":
        print("A:", answer_with_memory("Suggest a quick dinner for tonight."))
    elif step == "reset":
        for table in ("semantic", "episodic", "procedural"):
            DB.execute(f"DELETE FROM {table}")
        DB.commit()
        print("memory cleared")
