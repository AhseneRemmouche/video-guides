"""Offline checks for the YT SEO Insights app: no network, no API key, no paid calls.

Run from the project folder:  uv run python tests/run_checks.py
Fakes stand in for YouTube (a saved page), OpenAI, Claude and Gemini.
"""
import json
import os
import pathlib
import sys
from types import SimpleNamespace

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from src.common.custom_exception import CustomException
from src.utils import video_extractor
from src.core import seo_engine, seo_engine_claude

FIXTURE = (ROOT / "tests" / "fixtures" / "watch_page.html").read_text(encoding="utf-8")
FAKE_JSON = {
    "tags": [f"tag{i}" for i in range(1, 36)],
    "audience": "Beginners who want to learn Docker quickly.",
    "timestamps": [{"time": "00:00", "description": "Intro"}, {"time": "02:00", "description": "Images"}],
    "flaws": [{"issue": "Short title", "why_it_hurts": "Few keywords", "fix": "Add 'tutorial'"}],
}
# Models sometimes wrap JSON in text; _parse_json must still find it.
FAKE_REPLY = "Here you go:\n" + json.dumps(FAKE_JSON) + "\nThanks"
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("PASS " if ok else "FAIL ") + name + (f"  ({detail})" if detail else ""))


# 1. Video ID extraction
ex = video_extractor.VideoExtractor()
for url in ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ?t=42",
            "https://www.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ"]:
    check(f"extract_video_id {url}", ex.extract_video_id(url) == "dQw4w9WgXcQ")
try:
    ex.extract_video_id("https://example.com/watch")
    check("invalid URL raises", False)
except CustomException as e:
    check("invalid URL raises CustomException", True, str(e).split(" | ")[0])
# Quirk kept from the course: any 11-character path part counts as a video ID.
check("quirk: example.com/not-a-video accepted", ex.extract_video_id("https://example.com/not-a-video") == "not-a-video")

# 2. Metadata scraping against a saved page (requests.get replaced by a fake)
video_extractor.requests.get = lambda url, headers=None, timeout=None: SimpleNamespace(status_code=200, text=FIXTURE)
meta = video_extractor.get_video_metadata("https://youtu.be/dQw4w9WgXcQ")
check("metadata title", meta["title"] == "Learn Docker in 12 Minutes", meta["title"])
check("metadata duration/views/author", (meta["duration"], meta["views"], meta["author"]) == (725, 1534022, "Example Channel"))
# A page without the fields (e.g. a cookie-consent page) silently gives the defaults:
video_extractor.requests.get = lambda url, headers=None, timeout=None: SimpleNamespace(status_code=200, text="<html></html>")
meta_empty = video_extractor.get_video_metadata("https://youtu.be/dQw4w9WgXcQ")
check("consent-page defaults", (meta_empty["title"], meta_empty["duration"], meta_empty["views"]) == ("Untitled Video", 400, 100),
      f"{meta_empty['title']}, {meta_empty['duration']} s, {meta_empty['views']} views")

# 3. CustomException raised outside an except block (crashed in the course version)
e = CustomException("OpenAI API Key not found")
check("CustomException without active error", "Line Number : unknown" in str(e), str(e))

# 4. OpenAI engine with a fake client
captured = {}


def fake_create(**kw):
    captured.update(kw)
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=FAKE_REPLY))])


eng = seo_engine.SEOEngine(api_key="test-key-not-real")
eng.client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=fake_create)))
data = eng.generate(meta)
prompt = captured["messages"][1]["content"]
check("openai: model", captured["model"] == "gpt-4o-mini")
check("openai: prompt contains the real title", 'Title: "Learn Docker in 12 Minutes"' in prompt)
check("openai: 6 timestamps for 12 minutes", "Generate **6 timestamps**" in prompt)
check("openai: JSON parsed and validated", len(data["tags"]) == 35 and data["flaws"][0]["fix"] == "Add 'tutorial'")

# 5. Claude engine with a fake client
cap_c = {}


def fake_messages_create(**kw):
    cap_c.update(kw)
    return SimpleNamespace(content=[SimpleNamespace(type="thinking", thinking="..."), SimpleNamespace(type="text", text=FAKE_REPLY)])


eng_c = seo_engine_claude.SEOEngine(api_key="test-key-not-real", provider="claude")
eng_c.client = SimpleNamespace(messages=SimpleNamespace(create=fake_messages_create))
data_c = eng_c.generate(meta)
check("claude: model and max_tokens", cap_c["model"] == "claude-haiku-5-5" and cap_c["max_tokens"] >= 1000)
check("claude: no temperature sent", "temperature" not in cap_c)
check("claude: text block picked, JSON valid", data_c["audience"].startswith("Beginners"))

# 6. Gemini engine with a fake client
cap_g = {}


def fake_generate_content(**kw):
    cap_g.update(kw)
    return SimpleNamespace(text=json.dumps(FAKE_JSON))


eng_g = seo_engine_claude.SEOEngine(api_key="test-key-not-real", provider="gemini")
eng_g.client = SimpleNamespace(models=SimpleNamespace(generate_content=fake_generate_content))
data_g = eng_g.generate(meta)
check("gemini: model and JSON mode", cap_g["model"] == "gemini-3.5-flash-lite" and cap_g["config"].response_mime_type == "application/json")
check("gemini: JSON valid", len(data_g["timestamps"]) == 2)

# 7. Missing fields in the model's answer are caught
eng.client = SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(
    create=lambda **kw: SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='{"tags": []}'))]))))
try:
    eng.generate(meta)
    check("missing keys rejected", False)
except CustomException as err:
    check("missing keys rejected", "AI output missing for the audience" in str(err))

# 8. The Streamlit page, driven by Streamlit's own test runner (fakes for scraping and the model)
from streamlit.testing.v1 import AppTest


class FakeEngine:
    def __init__(self, api_key=None, provider=None):
        if not api_key:
            raise CustomException("no key")

    def generate(self, metadata):
        return FAKE_JSON


video_extractor.get_video_metadata = lambda url: meta
for app_file, module in [("app.py", seo_engine), ("app_claude.py", seo_engine_claude)]:
    module.SEOEngine = FakeEngine
    for env in ("OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_API_KEY"):
        os.environ.pop(env, None)  # no real key may leak into the test
    at = AppTest.from_file(str(ROOT / app_file), default_timeout=30)
    at.run()
    url_box = next(w for w in at.text_input if w.label == "Enter the YT URL")
    url_box.input("https://youtu.be/dQw4w9WgXcQ").run()
    check(f"{app_file}: video details shown", any("Learn Docker in 12 Minutes" in m.value for m in at.markdown))
    at.button[0].click().run()
    errors = [x.value for x in at.error]
    check(f"{app_file}: no key -> only 'Add the API Key First'", errors == ["Add the API Key First"], str(errors))
    key_box = next(w for w in at.text_input if w.label != "Enter the YT URL")
    key_box.input("test-key-not-real").run()
    at.button[0].click().run()
    subheaders = [s.value for s in at.subheader]
    check(f"{app_file}: insights rendered", "SEO Friendly Tags" in subheaders and "Flaws and Improvements" in subheaders,
          ", ".join(subheaders))

print(f"\n{sum(results)}/{len(results)} checks passed")
sys.exit(0 if all(results) else 1)
