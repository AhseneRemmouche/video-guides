from langchain_core.language_models.fake_chat_models import FakeListChatModel

GOOD = [
    "C4 D4 E4 G4 A4 G4 E4 D4",
    "C4-E4-G4 G3-B3-D4 A3-C4-E4 F3-A3-C4",
    "1.0 0.5 0.5 1.0 1.0 0.5 0.5 2.0",
    "A gentle piece in C major.",
]


class RecordingFake(FakeListChatModel):
    """A chat model that answers from a list and remembers every prompt it was sent."""
    prompts: list = []

    def _call(self, messages, stop=None, run_manager=None, **kwargs):
        self.prompts.append(messages[-1].content)
        return super()._call(messages, stop, run_manager, **kwargs)


def fake(responses=None):
    return RecordingFake(responses=list(responses or GOOD), prompts=[])
