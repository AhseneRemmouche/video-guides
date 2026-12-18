from unittest import mock

import pytest

import app.components.retriever as retriever
from app.components.llm import load_llm
from tests.fakes import ContextEchoLLM, RecordingLLM


def test_llm_providers_construct_without_network():
    assert type(load_llm("groq")).__name__ == "ChatGroq"
    assert type(load_llm("claude")).__name__ == "ChatAnthropic"
    assert type(load_llm("huggingface")).__name__ == "HuggingFaceEndpoint"
    assert load_llm("nonsense") is None                     # logged, returns None


def test_qa_chain_prompt_has_one_chunk_and_the_question(built_store):
    fake = RecordingLLM(responses=["Asthma narrows the airways."])
    with mock.patch.object(retriever, "load_llm", lambda *a, **k: fake):
        chain = retriever.create_qa_chain()
    out = chain.invoke({"query": "What is asthma?"})
    assert out["result"] == "Asthma narrows the airways."
    prompt = fake.seen[-1]
    assert prompt.startswith(" Answer the following medical question in 2-3 lines")
    assert "inhaler" in prompt and "What is asthma?" in prompt
    assert "Dehydration" not in prompt                      # k=1: only the closest chunk


def test_qa_chain_is_none_without_llm(built_store):
    with mock.patch.object(retriever, "load_llm", lambda *a, **k: None):
        assert retriever.create_qa_chain() is None


@pytest.fixture
def client(built_store):
    import app.application as application
    application.get_qa_chain.cache_clear()
    fake = RecordingLLM(responses=["Line one.\nLine two."] * 10)
    calls = []
    real_create = retriever.create_qa_chain

    def counting_create():
        calls.append(1)
        return real_create()

    with mock.patch.object(retriever, "load_llm", lambda *a, **k: fake), \
         mock.patch.object(application, "create_qa_chain", counting_create):
        yield application.app.test_client(), fake, calls
    application.get_qa_chain.cache_clear()


def test_chat_round_trip_builds_chain_once(client):
    c, fake, calls = client
    assert "Not medical advice" in c.get("/").get_data(as_text=True)
    r = c.post("/", data={"prompt": "What is asthma?"})
    assert r.status_code == 302                             # post, redirect, get
    c.post("/", data={"prompt": "What was my previous question?"})
    page = c.get("/").get_data(as_text=True)
    assert "Line one.<br>\nLine two." in page               # a real line break
    assert len(calls) == 1                                  # cached, not rebuilt per question
    assert "What is asthma?" not in fake.seen[-1]           # no chat memory reaches the LLM


def test_user_text_is_escaped(client):
    c, _, _ = client
    c.post("/", data={"prompt": "<script>alert(1)</script>"})
    page = c.get("/").get_data(as_text=True)
    assert "<script>alert(1)</script>" not in page
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in page


def test_clear_empties_the_chat(client):
    c, _, _ = client
    c.post("/", data={"prompt": "What is asthma?"})
    c.get("/clear")
    assert 'class="message user"' not in c.get("/").get_data(as_text=True)


def test_error_is_shown_when_chain_fails(workdir):
    import app.application as application
    application.get_qa_chain.cache_clear()
    with mock.patch.object(application, "create_qa_chain", lambda: None):
        page = application.app.test_client().post("/", data={"prompt": "hi"}).get_data(as_text=True)
    assert "QA chain could not be created" in page


def test_offline_echo_model_answers_from_the_notes(built_store):
    with mock.patch.object(retriever, "load_llm", lambda *a, **k: ContextEchoLLM()):
        chain = retriever.create_qa_chain()
    answer = chain.invoke({"query": "How long does a cold last?"})["result"]
    assert answer.startswith("From the notes:") and "cold" in answer.lower()
