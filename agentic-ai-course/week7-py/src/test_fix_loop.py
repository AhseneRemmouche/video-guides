"""Topic 2: a feedback loop where the AI writes code, the tests judge it, and the
test failures go back to the AI until every test passes.

Run:  uv run python src/test_fix_loop.py
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from llm import chat

TASK = """Write a Python function `parse_duration(text: str) -> int` that converts a
duration string into a number of seconds. Examples: "90s" -> 90, "2m" -> 120,
"1h30m" -> 5400, "1h 5m 10s" -> 3910. Spaces may appear between parts. Raise
ValueError for empty or invalid input such as "" or "abc" or "5x"."""

# The unit tests are the judge. The model never sees this file, only the failures.
TESTS = '''
import unittest
from solution import parse_duration

class TestParseDuration(unittest.TestCase):
    def test_seconds(self):
        self.assertEqual(parse_duration("90s"), 90)
    def test_minutes(self):
        self.assertEqual(parse_duration("2m"), 120)
    def test_combined(self):
        self.assertEqual(parse_duration("1h30m"), 5400)
    def test_spaces(self):
        self.assertEqual(parse_duration("1h 5m 10s"), 3910)
    def test_empty_raises(self):
        with self.assertRaises(ValueError):
            parse_duration("")
    def test_garbage_raises(self):
        with self.assertRaises(ValueError):
            parse_duration("abc")
    def test_bad_unit_raises(self):
        with self.assertRaises(ValueError):
            parse_duration("5x")

if __name__ == "__main__":
    unittest.main()
'''

SYSTEM = (
    "You are a careful Python developer. Reply with ONE ```python code block "
    "containing the complete module, and nothing else."
)


def extract_code(reply: str) -> str:
    match = re.search(r"```(?:python)?\s*\n(.*?)```", reply, re.DOTALL)
    return match.group(1) if match else reply


def run_tests(code: str) -> tuple[bool, str]:
    """Write the code next to the tests in a temp folder and run unittest."""
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "solution.py").write_text(code, encoding="utf-8")
        Path(folder, "test_solution.py").write_text(TESTS, encoding="utf-8")
        result = subprocess.run(
            [sys.executable, "-m", "unittest", "test_solution", "-v"],
            cwd=folder, capture_output=True, text=True, timeout=30,
        )
    return result.returncode == 0, result.stderr[-2500:]  # unittest reports on stderr


def generate_until_green(max_attempts: int = 4) -> str | None:
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": TASK}]
    for attempt in range(1, max_attempts + 1):
        reply = chat(messages)
        code = extract_code(reply)
        passed, report = run_tests(code)
        summary = re.findall(r"^(?:FAILED|OK).*$", report, re.MULTILINE)
        print(f"--- attempt {attempt}: {'PASS' if passed else 'FAIL'} {summary}")
        if passed:
            return code
        # The feedback: the model's own code plus the exact test report.
        messages.append({"role": "assistant", "content": reply})
        messages.append({
            "role": "user",
            "content": "The unit tests failed. Here is the test report:\n\n"
                       f"{report}\n\nFix the function. Reply with the complete corrected module.",
        })
    return None


if __name__ == "__main__":
    final = generate_until_green()
    print("\n=== Final code ===\n" + (final or "No passing version within the attempt limit."))
