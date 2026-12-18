"""Offline tests: a fake chat model replaces Groq/Claude.  uv run pytest -q"""
import os
import pathlib
import re
import subprocess
import sys

os.environ.setdefault("GROQ_API_KEY", "dummy-key-for-offline-test")
ROOT = pathlib.Path(__file__).resolve().parent.parent

import pytest  # noqa: E402
from langchain_core.language_models.fake_chat_models import FakeListChatModel  # noqa: E402
from langchain_core.messages import AIMessage, HumanMessage  # noqa: E402

import src.chains.itinerary_chain as chain  # noqa: E402
from src.core.planner import TravelPlanner  # noqa: E402
from src.utils import logger as logger_module  # noqa: E402
from src.utils.custom_exception import CustomException  # noqa: E402


@pytest.fixture
def fake_llm(monkeypatch):
    fake = FakeListChatModel(responses=["- 9:00 Red Fort\n- 11:30 Lotus Temple"])
    monkeypatch.setattr(chain, "llm", fake)
    return fake


def test_prompt_is_filled_with_city_and_interests():
    msgs = chain.itnineary_prompt.format_messages(city="Goa", interests="beach, food")
    assert [type(m).__name__ for m in msgs] == ["SystemMessage", "HumanMessage"]
    assert "for Goa based on user's interest : beach, food." in msgs[0].content
    assert msgs[1].content == "Create a itineary for my day trip"


def test_planner_end_to_end(fake_llm):
    p = TravelPlanner()
    p.set_city("Delhi")
    p.set_interests(" Red Fort ,Lotus Temple ")
    out = p.create_itineary()
    assert p.interests == ["Red Fort", "Lotus Temple"]
    assert out.startswith("- 9:00 Red Fort")
    assert [type(m) for m in p.messages] == [HumanMessage, HumanMessage, AIMessage]


def test_list_reply_is_turned_into_text(monkeypatch):
    class BlocksReply:
        content = [{"type": "thinking", "thinking": "..."}, {"type": "text", "text": "- Beach walk"}]

    class Fake:
        def invoke(self, messages):
            return BlocksReply()

    monkeypatch.setattr(chain, "llm", Fake())
    assert chain.generate_itineary("Goa", ["beach"]) == "- Beach walk"


def test_model_error_becomes_custom_exception(monkeypatch):
    class Broken:
        def invoke(self, messages):
            raise RuntimeError("401 invalid api key")

    monkeypatch.setattr(chain, "llm", Broken())
    p = TravelPlanner()
    p.set_city("Delhi")
    p.set_interests("food")
    with pytest.raises(CustomException) as err:
        p.create_itineary()
    assert re.match(r"Failed to create itineary \| Error: 401 invalid api key \| File: .+planner\.py \| Line: \d+$",
                    str(err.value))


def test_log_line_format():
    """Start a fresh Python (pytest has its own logging set-up) and check both outputs: stdout and the log file."""
    code = "from src.core.planner import TravelPlanner; TravelPlanner()"
    run = subprocess.run([sys.executable, "-c", code], capture_output=True, text=True, cwd=ROOT,
                         env={**os.environ, "PYTHONPATH": str(ROOT)})
    line = r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3} - INFO - Intilaized TravelPlanner instance$"
    assert re.match(line, run.stdout.strip().splitlines()[-1])
    with open(ROOT / logger_module.LOG_FILE, encoding="utf-8") as f:
        assert re.match(line, f.read().strip().splitlines()[-1])
