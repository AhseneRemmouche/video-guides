from flipkart.data_ingestion import DataIngestor
from flipkart.rag_chain import RAGChainBuilder

CFG = {"configurable": {"session_id": "test-session"}}


def test_first_question_skips_rephrasing(offline):
    chain = RAGChainBuilder(DataIngestor().ingest(load_existing=False)).build_chain()
    out = chain.invoke({"input": "Suggest a headset with good battery backup"}, config=CFG)
    assert out["answer"] == "answer 1"
    assert len(out["context"]) == 3              # k=3 reviews were stuffed into the prompt
    seen = offline["model"].seen
    assert len(seen) == 1                        # no history yet: only the answer call
    system_text = seen[0][0][1]
    assert "CONTEXT:" in system_text and "QUESTION: Suggest a headset" in system_text
    # The stuff chain puts only page_content (the review) into the prompt, not the metadata:
    titles = {d.metadata["product_name"] for d in out["context"]}
    assert not any(t in system_text for t in titles)


def test_follow_up_is_rephrased_with_history(offline):
    builder = RAGChainBuilder(DataIngestor().ingest(load_existing=False))
    chain = builder.build_chain()
    chain.invoke({"input": "Which realme buds have the best bass?"}, config=CFG)
    out = chain.invoke({"input": "And how is its battery?"}, config=CFG)
    assert out["answer"] == "answer 2"
    seen = offline["model"].seen
    assert len(seen) == 3                        # answer, then rephrase + answer
    rephrase_call = seen[1]
    assert rephrase_call[0] == ("system", "Given the chat history and user question, rewrite it as a standalone question.")
    assert ("human", "Which realme buds have the best bass?") in rephrase_call
    assert ("ai", "answer 1") in rephrase_call
    history = builder.history_store["test-session"].messages
    assert [m.type for m in history] == ["human", "ai", "human", "ai"]


def test_sessions_are_separate(offline):
    builder = RAGChainBuilder(DataIngestor().ingest(load_existing=False))
    chain = builder.build_chain()
    chain.invoke({"input": "q1"}, config={"configurable": {"session_id": "alice"}})
    chain.invoke({"input": "q2"}, config={"configurable": {"session_id": "bob"}})
    assert set(builder.history_store) == {"alice", "bob"}
    assert len(offline["model"].seen) == 2       # bob's first question has no history: no rephrase
