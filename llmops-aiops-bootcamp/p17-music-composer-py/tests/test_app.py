import pathlib

from streamlit.testing.v1 import AppTest

import app.main
from tests.fakes import GOOD, fake

APP = str(pathlib.Path(__file__).resolve().parent.parent / "app.py")


def run_app(monkeypatch, answers):
    monkeypatch.setattr(app.main, "make_llm", lambda temperature=0.7: fake(answers))
    at = AppTest.from_file(APP, default_timeout=60).run()
    at.text_input[0].input("a happy birthday tune")
    at.selectbox[0].select("Happy")
    return at.button[0].click().run()


def test_page_layout():
    at = AppTest.from_file(APP, default_timeout=60).run()
    assert at.title[0].value == "AI MUSIC COMPOSER"
    assert at.selectbox[0].options == ["Sad", "Happy", "Jazz", "Romantic", "Extreme"]
    assert not at.exception


def test_generate_shows_audio_midi_and_summary(monkeypatch):
    at = run_app(monkeypatch, GOOD)
    assert not at.exception
    assert at.success[0].value == "Music generated sucesfully...."
    assert len(at.get("audio")) == 1
    assert len(at.get("download_button")) == 1
    assert at.text[0].value == "A gentle piece in C major."


def test_no_notes_gives_a_message_not_a_crash(monkeypatch):
    at = run_app(monkeypatch, ["Sure! Here is", "none", "none", "x"])
    assert not at.exception
    assert "without any notes" in at.error[0].value
    assert len(at.get("audio")) == 0


def test_nothing_happens_without_a_description():
    at = AppTest.from_file(APP, default_timeout=60).run()
    at.button[0].click().run()
    assert not at.exception and not at.success
