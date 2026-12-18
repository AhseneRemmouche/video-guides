"""Drive the Streamlit page without a browser (streamlit.testing AppTest). No model is called.

Run from the project folder:  uv run python tests/run_ui_apptest.py
"""
import os
import pathlib

from streamlit.testing.v1 import AppTest

ROOT = pathlib.Path(__file__).resolve().parent.parent
os.chdir(ROOT)  # app.py imports "src..." from the project folder

for script in ("app.py", "app_claude.py"):
    print(f"=== {script}")
    os.environ.pop("ANTHROPIC_API_KEY", None)
    at = AppTest.from_file(str(ROOT / script), default_timeout=30).run()
    print("title:", at.title[0].value, "| caption:", at.caption[0].value)
    print("before a key:", [w.value for w in at.warning])

    at.sidebar.text_input[0].input("not-a-real-key").run()
    print("after a key, warnings:", [w.value for w in at.warning])
    print("subheaders:", [s.value for s in at.subheader])
    print("buttons:", [b.label for b in at.button])

    at.button[0].click().run()  # click Analyze without uploading anything
    print("errors shown:", [e.value for e in at.error])
    print("exception:", [x.message.split(" | ")[0] for x in at.exception] or "none")
