"""Drive the Streamlit page without a browser (streamlit.testing AppTest) with a fake model.

Run from the project folder:  uv run python tests/run_ui_apptest.py
It generates a 2-question quiz, picks the CORRECT option for both questions, submits, and prints the score.
"""
import os
import sys

sys.path.insert(0, os.getcwd())
from langchain_core.language_models.fake_chat_models import FakeListChatModel
from streamlit.testing.v1 import AppTest

import src.generator.question_generator as qg

Q1 = '{"question": "What is the capital of France?", "options": ["London", "Berlin", "Paris", "Madrid"], "correct_answer": "Paris"}'
Q2 = '{"question": "Largest ocean?", "options": ["Atlantic", "Indian", "Arctic", "Pacific"], "correct_answer": "Pacific"}'
def plain(s):  # the app prints two emoji marks; show them as [ok] / [x] in the console
    return s.replace("\u2705", "[ok]").replace("\u274c", "[x]")


fake = FakeListChatModel(responses=[Q1, Q2])
for name in ("get_groq_llm", "get_llm"):
    if hasattr(qg, name):
        setattr(qg, name, lambda: fake)

# absolute path: newer Streamlit resolves a relative path from this test file, not from the current folder
at = AppTest.from_file(os.path.join(os.getcwd(), "application.py"), default_timeout=60).run()
print("title:", at.title[0].value)
print("sidebar:", [s.label for s in at.sidebar.selectbox], [t.label for t in at.sidebar.text_input],
      [n.label for n in at.sidebar.number_input])
at.sidebar.text_input[0].input("geography")
at.sidebar.number_input[0].set_value(2)
at.sidebar.button[0].click().run()                       # Generate Quiz
print("questions shown:", [m.value for m in at.markdown if m.value.startswith("**Question")])
print("radio options (default = first):", [r.value for r in at.radio])

at.radio[0].set_value("Paris").run()                     # the user picks the right answers
at.radio[1].set_value("Pacific").run()
print("user picked:", [r.value for r in at.radio])
print("answers stored by QuizManager:", at.session_state.quiz_manager.user_answers)

next(b for b in at.button if b.label == "Submit Quiz").click().run()
print("score line:", [m.value for m in at.markdown if "Score" in m.value])
print("green (correct):", [plain(s.value) for s in at.success])
print("red (wrong):", [plain(e.value) for e in at.error])
print("exceptions:", [x.message for x in at.exception] or "none")
