"""No network: every HTTP call to Groq is replaced by a fake response (monkeypatch)."""
import base64
import io
from types import SimpleNamespace

import numpy as np
import pytest
from werkzeug.datastructures import FileStorage

from make_face import cartoon_face, jpeg_bytes
from app.utils import celebrity_detector as cd_mod
from app.utils import qa_engine as qa_mod
from app.utils.image_handler import process_image

ANSWER = """- **Full Name**: Ada Example
- **Profession**: Test pilot
- **Nationality**: Fictional
- **Famous For**: Being a test fixture
- **Top Achievements**:
  - First fake flight
  - Passed every unit test"""


class FakeResponse:
    def __init__(self, status, content=""):
        self.status_code = status
        self._content = content

    def json(self):
        return {"choices": [{"message": {"content": self._content}}]}


@pytest.fixture
def calls(monkeypatch):
    seen = []

    def fake_post(url, headers=None, json=None):
        seen.append({"url": url, "headers": headers, "json": json})
        if isinstance(json["messages"][0]["content"], list):   # vision request
            return FakeResponse(200, ANSWER)
        return FakeResponse(200, "Ada Example flew 1,000 fake hours.")

    monkeypatch.setattr(cd_mod.requests, "post", fake_post)
    monkeypatch.setattr(qa_mod.requests, "post", fake_post)
    return seen


def upload(data, name="face.jpg"):
    return FileStorage(stream=io.BytesIO(data), filename=name, content_type="image/jpeg")


# ---------- image_handler.py ----------
def test_face_found_and_box_drawn():
    raw = jpeg_bytes(cartoon_face(400))
    out, box = process_image(upload(raw))
    assert box is not None
    x, y, w, h = (int(v) for v in box)
    assert w > 200 and h > 200                      # the head fills most of the picture
    assert out != raw and out[:2] == b"\xff\xd8"    # a new JPEG (with the green box)


def test_no_face_returns_original_bytes():
    import cv2
    blank = np.full((300, 300, 3), 255, np.uint8)
    raw = jpeg_bytes(blank)
    out, box = process_image(upload(raw))
    assert box is None and out == raw


def test_largest_face_wins():
    import cv2
    canvas = np.full((420, 700, 3), (200, 200, 200), np.uint8)
    canvas[10:410, 10:410] = cartoon_face(400)
    canvas[110:310, 480:680] = cartoon_face(200)
    out, box = process_image(upload(jpeg_bytes(canvas)))
    assert int(box[0]) < 400 and int(box[2]) > 250   # the big face on the left


# ---------- celebrity_detector.py ----------
def test_identify_sends_image_and_parses_name(calls):
    det = cd_mod.CelebrityDetector()
    text, name = det.identify(b"\xff\xd8fake")
    req = calls[0]
    assert req["url"] == "https://api.groq.com/openai/v1/chat/completions"
    assert req["headers"]["Authorization"] == "Bearer test-key-not-real"
    parts = req["json"]["messages"][0]["content"]
    assert parts[0]["type"] == "text" and "celebrity recognition expert" in parts[0]["text"]
    assert parts[1]["image_url"]["url"] == "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8fake").decode()
    assert req["json"]["model"] == "qwen/qwen3.8-27b"
    assert req["json"]["reasoning_effort"] == "none" and req["json"]["max_tokens"] == 1024
    assert name == "Ada Example" and text == ANSWER


def test_identify_error_returns_unknown(monkeypatch):
    monkeypatch.setattr(cd_mod.requests, "post", lambda *a, **k: FakeResponse(404))
    assert cd_mod.CelebrityDetector().identify(b"x") == ("Unknown", "")


def test_extract_name_edge_cases():
    det = cd_mod.CelebrityDetector()
    assert det.extract_name("Unknown") == "Unknown"
    assert det.extract_name("- **Full Name**: Jean: The Second") == "Jean"   # split(":")[1] cuts at the 2nd colon
    assert det.extract_name("Full Name: Ada") == "Unknown"                   # format not followed


# ---------- qa_engine.py ----------
def test_qa_payload_and_answer(calls):
    ans = qa_mod.QAEngine().ask_about_celebrity("Ada Example", "How many hours?")
    p = calls[0]["json"]
    assert "questions about Ada Example" in p["messages"][0]["content"]
    assert p["temperature"] == 0.5 and p["max_tokens"] == 512 and p["model"] == "qwen/qwen3.8-27b"
    assert ans.startswith("Ada Example flew")


def test_qa_error_message(monkeypatch):
    monkeypatch.setattr(qa_mod.requests, "post", lambda *a, **k: FakeResponse(500))
    assert qa_mod.QAEngine().ask_about_celebrity("A", "B") == "Sorry I couldn't find the answer"


# ---------- Flask routes (test client) ----------
@pytest.fixture
def client(calls):
    from app import create_app
    app = create_app()
    app.config["TESTING"] = True
    return app.test_client()


def test_get_page(client):
    r = client.get("/")
    assert r.status_code == 200 and b"Detect Celebrity" in r.data


def test_css_is_served(client):
    # the course's create_app() gave 404 here: Flask looked in app/static
    r = client.get("/static/style.css")
    assert r.status_code == 200 and b".answer-box" in r.data


def test_upload_then_question(client, calls):
    r = client.post("/", data={"image": (io.BytesIO(jpeg_bytes(cartoon_face())), "face.jpg")},
                    content_type="multipart/form-data")
    html = r.get_data(as_text=True)
    assert r.status_code == 200
    assert "Ada Example" in html and "data:image/jpeg;base64," in html
    assert 'name="player_name" value=" Ada Example"' in html      # first line, split at ":" (leading space kept)
    img = html.split('name="result_img_data" value="')[1].split('"')[0]
    r2 = client.post("/", data={"question": "How many hours?", "player_name": " Ada Example",
                                "player_info": ANSWER, "result_img_data": img})
    assert "Ada Example flew 1,000 fake hours." in r2.get_data(as_text=True)
    assert len(calls) == 2


def test_no_face_message(client, calls):
    blank = np.full((300, 300, 3), 255, np.uint8)
    r = client.post("/", data={"image": (io.BytesIO(jpeg_bytes(blank)), "blank.jpg")},
                    content_type="multipart/form-data")
    html = r.get_data(as_text=True)
    assert "No face detected" not in html          # set, but only shown inside {% if result_img_data %}
    assert len(calls) == 1                         # the vision model was still called (and paid for)


def test_big_photo_goes_back_in_the_question_form(calls):
    """The question form posts the whole photo back as base64 text (urlencoded, no file part).
    Flask 3.1's 500 KB MAX_FORM_MEMORY_SIZE only applies to multipart forms, so a big photo is fine."""
    from app import create_app
    big = "A" * 700_000
    r = create_app().test_client().post("/", data={"question": "q", "player_name": "n",
                                                    "player_info": "i", "result_img_data": big})
    assert r.status_code == 200 and big in r.get_data(as_text=True)


# ---------- Claude / Gemini twins with fake clients ----------
class FakeAnthropic:
    def __init__(self, text):
        self.text, self.sent = text, None
        self.messages = self

    def create(self, **kw):
        self.sent = kw
        return SimpleNamespace(content=[SimpleNamespace(type="text", text=self.text)])


class FakeGemini:
    def __init__(self, text):
        self.text, self.sent = text, None
        self.models = self

    def generate_content(self, **kw):
        self.sent = kw
        return SimpleNamespace(text=self.text)


def test_claude_vision(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "claude")
    from app.utils.celebrity_detector_claude import CelebrityDetector
    fake = FakeAnthropic(ANSWER)
    text, name = CelebrityDetector(client=fake).identify(b"\xff\xd8img")
    block = fake.sent["messages"][0]["content"][0]
    assert fake.sent["model"] == "claude-haiku-5-5" and "temperature" not in fake.sent
    assert block["type"] == "image" and block["source"]["media_type"] == "image/jpeg"
    assert name == "Ada Example"


def test_gemini_vision(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    pytest.importorskip("google.genai")
    from app.utils.celebrity_detector_claude import CelebrityDetector
    fake = FakeGemini(ANSWER)
    text, name = CelebrityDetector(client=fake).identify(b"\xff\xd8img")
    assert fake.sent["model"] == "gemini-3.5-flash-lite" and name == "Ada Example"


def test_claude_qa(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "claude")
    from app.utils.qa_engine_claude import QAEngine
    fake = FakeAnthropic("About 1,000 hours.")
    assert QAEngine(client=fake).ask_about_celebrity("Ada", "Hours?") == "About 1,000 hours."
    assert fake.sent["max_tokens"] >= 1000
