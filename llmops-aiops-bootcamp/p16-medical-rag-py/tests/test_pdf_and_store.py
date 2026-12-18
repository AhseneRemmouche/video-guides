from app.components.pdf_loader import create_text_chunks, load_pdf_files
from app.components.vector_store import load_vector_store


def test_pdf_pages_become_chunks(workdir):
    docs = load_pdf_files()
    assert len(docs) == 3                                   # one Document per PDF page
    chunks = create_text_chunks(docs)
    assert len(chunks) == 9
    assert max(len(c.page_content) for c in chunks) <= 500  # CHUNK_SIZE counts characters
    assert {c.metadata["page"] for c in chunks} == {0, 1, 2}


def test_missing_data_folder_returns_empty_lists(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)                             # no data/ here
    assert load_pdf_files() == []                           # error is logged, not raised
    assert create_text_chunks([]) == []


def test_no_store_yet_returns_none(workdir):
    assert load_vector_store() is None                      # only a warning in the log


def test_data_loader_builds_faiss_index(built_store):
    files = sorted(p.name for p in (built_store / "vectorstore" / "db_faiss").iterdir())
    assert files == ["index.faiss", "index.pkl"]
    db = load_vector_store()
    assert db.index.ntotal == 9 and db.index.d == 384       # 9 chunks, MiniLM = 384 numbers
    best = db.similarity_search("wheezing and inhalers", k=1)[0]
    assert "Asthma" in best.page_content
