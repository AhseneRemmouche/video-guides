"""Run the analyzer end to end with a FAKE model: no API key, no network, no cost.

Run from the project folder:  uv run python tests/run_with_fake_llm.py
It swaps ChatOpenAI (course version) and make_llm (Claude + Gemini version) for a small fake
that answers like a model would, then reads the sample PDFs and prints each result.
"""
import io
import json
import pathlib
import re
import sys
import threading

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))  # so "import src..." works when this file is run directly

import src.core.agents as course            # noqa: E402  (the course's agents.py)
import src.core.agents_claude as claude     # noqa: E402  (the Claude + Gemini twin)
from src.common.custom_exception import CustomException  # noqa: E402

VOCAB = ["Python", "NumPy", "Pandas", "Scikit-learn", "PyTorch", "TensorFlow", "Docker",
         "Kubernetes", "MLflow", "Kubeflow", "Prometheus", "Grafana", "AWS", "GCP"]
CALLS = []


class Reply:
    def __init__(self, content):
        self.content = content


class FakeChat:
    """Answers the two prompts of agents.py the way a model would."""

    def __init__(self, style="plain", **kwargs):
        self.style = style  # "plain" = bare JSON, "fenced" = ```json fences, "claude" = blocks + fences
        self.kwargs = kwargs      # model name etc., recorded for the report

    def invoke(self, prompt):
        CALLS.append(threading.current_thread().name)
        if "Extract only technical skills" in prompt:
            jd = prompt.split("\n\n")[-1].lower()
            answer = json.dumps([s for s in VOCAB if s.lower() in jd])
        else:
            skill = re.search(r'proficiency in "([^"]+)"', prompt).group(1)
            resume = prompt.lower().split("resume:", 1)[1].split("return only", 1)[0]
            score = 9 if skill.lower() in resume else 1
            answer = json.dumps({"skill": skill, "score": score})
        if self.style == "fenced":
            return Reply("```json\n" + answer + "\n```")
        if self.style == "claude":
            return Reply([{"type": "thinking", "thinking": "..."},
                          {"type": "text", "text": "```json\n" + answer + "\n```"}])
        return Reply(answer)


class Upload(io.BytesIO):
    """Behaves like Streamlit's UploadedFile: bytes plus a .name."""

    def __init__(self, path):
        super().__init__(path.read_bytes())
        self.name = path.name


def sample(name):
    return Upload(ROOT / "samples" / name)


def show(title, result):
    print(f"--- {title}")
    print(json.dumps(result, indent=2))


# 1. Course agents.py with the fake in place of ChatOpenAI
course.ChatOpenAI = lambda **kw: FakeChat("plain", **kw)
agent = course.ResumeAnalysisAgent()
show("course agents.py, data engineer resume vs ML engineer JD (PDF)",
     agent.analyze(sample("resume_data_engineer.pdf"), sample("jd_ml_engineer.pdf")))
print("model calls:", len(CALLS), "| worker threads used:", sorted(set(CALLS)))

# 2. Same JD against itself: every skill is "in the resume", so the candidate is shortlisted
CALLS.clear()
show("course agents.py, JD used as the resume (TXT path)",
     agent.analyze(sample("jd_ml_engineer.txt"), sample("jd_ml_engineer.txt")))

# 3. The course code with a fenced reply (```json ... ```): json.loads fails
course.ChatOpenAI = lambda **kw: FakeChat("fenced", **kw)
try:
    agent.analyze(sample("resume_data_engineer.pdf"), sample("jd_ml_engineer.pdf"))
except CustomException as e:
    print("--- course agents.py with a fenced reply raises:\n", str(e).split(" | File Name")[0])

# 4. No file uploaded (what app.py does when you click without uploading)
try:
    agent.analyze(None, sample("jd_ml_engineer.pdf"))
except CustomException as e:
    print("--- analyze(None, jd) raises:\n", str(e).split(" | File Name")[0])

# 5. Claude + Gemini twin: thinking block + fenced JSON are handled
claude.make_llm = lambda: FakeChat("claude")
show("agents_claude.py with Claude-style replies",
     claude.ResumeAnalysisAgent().analyze(sample("resume_data_engineer.pdf"), sample("jd_ml_engineer.pdf")))

# 6. CustomException raised outside an except block
try:
    raise CustomException("raised outside except")
except AttributeError as e:
    print("--- CustomException outside except fails with AttributeError:", e)

logs = sorted((ROOT / "logs").glob("log_*.log"))
print("--- last 3 lines of", logs[-1].name)
print("".join(logs[-1].read_text(encoding="utf-8").splitlines(keepends=True)[-3:]), end="")
