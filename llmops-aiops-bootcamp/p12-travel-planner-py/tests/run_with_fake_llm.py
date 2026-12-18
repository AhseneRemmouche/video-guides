"""Run the whole planner with a fake chat model: no API key, no network, no cost.

uv run python tests/run_with_fake_llm.py
"""
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
os.chdir(ROOT)  # logs/ is created relative to the working folder, as in the course
os.environ.setdefault("GROQ_API_KEY", "dummy-key-for-offline-test")  # ChatGroq refuses to start without a key

from langchain_core.language_models.fake_chat_models import FakeListChatModel  # noqa: E402

import src.chains.itinerary_chain as chain  # noqa: E402
from src.core.planner import TravelPlanner  # noqa: E402

FAKE_ANSWER = "- 9:00 Red Fort\n- 11:30 Lotus Temple\n- 13:30 Lunch nearby\n- 16:30 Shopping"


class RecordingFake(FakeListChatModel):
    """A fake model that also remembers the messages it was sent."""

    def invoke(self, input, *args, **kwargs):
        print("Messages sent to the model:")
        for m in input:
            print(f"  {type(m).__name__}: {m.content}")
        return super().invoke(input, *args, **kwargs)


print("Real model object built by make_llm():", type(chain.llm).__name__, getattr(chain.llm, "model_name", ""))
chain.llm = RecordingFake(responses=[FAKE_ANSWER])  # swap the real model for the fake one

planner = TravelPlanner()
planner.set_city("Delhi")
planner.set_interests("Red Fort, Lotus Temple")
itinerary = planner.create_itineary()

print("\nInterests as a list:", planner.interests)
print("History kept in planner.messages:")
for m in planner.messages:
    print(f"  {type(m).__name__}: {m.content!r}")
print("\nItinerary returned to the page:\n" + itinerary)
