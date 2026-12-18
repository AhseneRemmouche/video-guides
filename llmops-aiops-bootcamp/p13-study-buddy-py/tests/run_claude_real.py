"""Optional: two real calls to Claude through the app's own code (LLM_PROVIDER=claude).

Run from the project folder (needs ANTHROPIC_API_KEY in .env):
    uv run --env-file .env python tests/run_claude_real.py
"""
import os
import sys

sys.path.insert(0, os.getcwd())
os.environ["LLM_PROVIDER"] = "claude"

from src.config.settings import settings
settings.LLM_PROVIDER = "claude"  # settings was read at import; make sure the switch is on
from src.generator.question_generator import QuestionGenerator

gen = QuestionGenerator()
print("model class:", type(gen.llm).__name__, "| model:", gen.llm.model)
mcq = gen.generate_mcq("Solar system", "easy")
print("MCQ:", mcq.question)
print("   options:", mcq.options, "| correct:", mcq.correct_answer)
blank = gen.generate_fill_blank("Solar system", "easy")
print("Fill-in:", blank.question, "| answer:", blank.answer)
