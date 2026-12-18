"""Drive the Streamlit page without a browser (streamlit.testing.AppTest) and with a fake model."""
import os

os.environ.setdefault("GROQ_API_KEY", "dummy-key-for-offline-test")

from langchain_core.language_models.fake_chat_models import FakeListChatModel  # noqa: E402
from streamlit.testing.v1 import AppTest  # noqa: E402

import src.chains.itinerary_chain as chain  # noqa: E402


def test_page(monkeypatch):
    monkeypatch.setattr(chain, "llm", FakeListChatModel(responses=["- 9:00 Red Fort"]))
    at = AppTest.from_file("../app.py").run(timeout=30)  # path is relative to this file; the first run is slow
    assert at.title[0].value == "AI Travel Itineary Planner"
    assert [t.label for t in at.text_input] == ["Enter the city name for your trip",
                                                "Enter your interests (comma-seperated )"]
    at.button[0].click().run()  # submit an empty form
    assert at.warning[0].value == "Please fill City or Interest to move forward"
    at.text_input[0].input("Delhi")
    at.text_input[1].input("Red Fort")
    at.button[0].click().run()
    assert at.subheader[0].value == "Your Itineary"
    assert at.markdown[-1].value == "- 9:00 Red Fort"
    assert not at.exception
