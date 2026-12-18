"""Run the question generator with a fake chat model: no Groq key, no network call.

Run from the project folder:  uv run python tests/run_with_fake_llm.py
"""
import os
import sys

sys.path.insert(0, os.getcwd())  # so "src..." imports work when started from the project folder
from langchain_core.language_models.fake_chat_models import FakeListChatModel

import src.generator.question_generator as qg

MCQ = '{"question": "What is the capital of France?", "options": ["London", "Berlin", "Paris", "Madrid"], "correct_answer": "Paris"}'
BLANK = '{"question": "The capital of France is _____.", "answer": "Paris"}'


def use_fake(*replies):
    """Make QuestionGenerator() get a fake model that answers with these replies, in order."""
    fake = FakeListChatModel(responses=list(replies))
    for name in ("get_groq_llm", "get_llm"):  # course code uses get_groq_llm; the "runs today" code uses get_llm
        if hasattr(qg, name):
            setattr(qg, name, lambda: fake)


print("1. valid MCQ reply")
use_fake(MCQ)
q = qg.QuestionGenerator().generate_mcq("geography", "easy")
print("  ", type(q).__name__, q.question, q.options, "->", q.correct_answer)

print("2. valid fill-in-the-blank reply")
use_fake(BLANK)
q = qg.QuestionGenerator().generate_fill_blank("geography", "easy")
print("  ", type(q).__name__, q.question, "->", q.answer)

print("3. first reply is not JSON, second is: the retry loop recovers")
use_fake("Sure! Here is a question about France.", MCQ)
q = qg.QuestionGenerator().generate_mcq("geography")
print("   recovered:", q.question)

print("4. three bad replies in a row (MAX_RETRIES = 3): CustomException")
use_fake("no json", "still no json", "nope")
try:
    qg.QuestionGenerator().generate_mcq("geography")
except Exception as e:
    print("  ", type(e).__name__ + ":", str(e).split(" | ")[0])

print("5. the model returns 3 options: the structure check rejects it (no retry for this)")
use_fake('{"question": "Pick one", "options": ["a", "b", "c"], "correct_answer": "a"}')
try:
    qg.QuestionGenerator().generate_mcq("geography")
except Exception as e:
    print("  ", type(e).__name__ + ":", str(e).split(" | ")[0])

print("6. question sent as a dict with a 'description' key: the validator unwraps it")
use_fake('{"question": {"description": "Which ocean is largest?"}, "options": ["Pacific", "Atlantic", "Indian", "Arctic"], "correct_answer": "Pacific"}')
q = qg.QuestionGenerator().generate_mcq("geography")
print("   question:", repr(q.question))
