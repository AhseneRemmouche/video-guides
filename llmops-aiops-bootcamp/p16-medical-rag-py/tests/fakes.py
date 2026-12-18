"""Stand-ins for the LLM, so the tests need no key and no network."""
import re

from langchain_core.language_models.fake import FakeListLLM
from langchain_core.language_models.llms import LLM


class RecordingLLM(FakeListLLM):
    """Answers from a list and keeps every prompt it received in .seen."""
    seen: list = []

    def _call(self, prompt, stop=None, run_manager=None, **kwargs):
        self.seen.append(prompt)
        return super()._call(prompt, stop, run_manager, **kwargs)


class ContextEchoLLM(LLM):
    """No AI at all: answers with the first two sentences of the retrieved context.
    Enough to see which chunk the retriever found."""

    @property
    def _llm_type(self) -> str:
        return "context-echo"

    def _call(self, prompt, stop=None, run_manager=None, **kwargs):
        m = re.search(r"Context:\s*(.*?)\s*Question:", prompt, re.S)
        context = " ".join((m.group(1) if m else "").split())
        sentences = re.split(r"(?<=[.!?])\s+", context)
        return "From the notes: " + " ".join(sentences[:2])
