"""The Streamlit page driven by Streamlit's AppTest, with requests.post replaced (no backend needed)."""
from unittest.mock import patch

from streamlit.testing.v1 import AppTest


class FakeResponse:
    status_code = 200
    text = ""

    def json(self):
        return {"response": "line one\nline two"}


def test_page_sends_payload_and_shows_answer():
    with patch("requests.post", return_value=FakeResponse()) as post:
        at = AppTest.from_file("../app/frontend/ui.py", default_timeout=30).run()
        assert at.title[0].value == "Multi AI Agent using Groq and Tavily"
        assert at.selectbox[0].options == ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "claude-haiku-5-5"]
        at.text_area[0].input("You are a finance agent.")
        at.checkbox[0].check()
        at.text_area[1].input("Top stocks today?")
        at.button[0].click().run()
    url, = post.call_args.args
    assert url == "http://127.0.0.1:9999/chat"
    assert post.call_args.kwargs["json"] == {"model_name": "openai/gpt-oss-120b", "system_prompt": "You are a finance agent.",
                                             "messages": ["Top stocks today?"], "allow_search": True}
    assert at.subheader[0].value == "Agent Response"
    assert at.markdown[-1].value == "line one<br>line two"


def test_empty_query_sends_nothing():
    with patch("requests.post") as post:
        at = AppTest.from_file("../app/frontend/ui.py", default_timeout=30).run()
        at.button[0].click().run()
    post.assert_not_called()
