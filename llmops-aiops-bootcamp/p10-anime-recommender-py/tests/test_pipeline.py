import pandas as pd

from conftest import FAKE_ANSWER, ROOT


def test_data_loader_combines_three_columns(tmp_path):
    from src.data_loader import AnimeDataLoader
    out = tmp_path / "processed.csv"
    AnimeDataLoader("data/anime_with_synopsis.csv", str(out)).load_and_process()
    df = pd.read_csv(out)
    assert list(df.columns) == ["combined_info"]
    assert df["combined_info"].iloc[0].startswith("Title: Cowboy Bebop Overview: ")
    assert "Genres : " in df["combined_info"].iloc[0]


def test_build_twice_gives_same_count(built_store):
    from pipeline.build_pipeline import main
    from src.vector_store import VectorStoreBuilder
    rows = len(pd.read_csv("data/anime_updated.csv"))
    first = VectorStoreBuilder("").load_vector_store()._collection.count()
    main()  # build again
    second = VectorStoreBuilder("").load_vector_store()._collection.count()
    assert first == second == rows


def test_retriever_finds_naruto_like_rows(built_store):
    from src.vector_store import VectorStoreBuilder
    retriever = VectorStoreBuilder("").load_vector_store().as_retriever()
    docs = retriever.invoke("ninja anime like Naruto")
    assert len(docs) == 4                      # default k=4
    assert any("Naruto" in d.page_content for d in docs)


def test_recommendation_pipeline_with_fake_llm(built_store, fake_groq):
    from pipeline.pipeline import AnimeRecommendationPipeline
    answer = AnimeRecommendationPipeline().recommend("light hearted anime with school settings")
    assert answer == FAKE_ANSWER
    prompt = fake_groq.last_prompt
    assert "You are an expert anime recommender" in prompt
    assert "light hearted anime with school settings" in prompt
    assert prompt.count("combined_info: Title:") == 4   # four retrieved rows were stuffed in


def test_streamlit_page_with_fake_llm(built_store, fake_groq):
    from streamlit.testing.v1 import AppTest
    at = AppTest.from_file(str(ROOT / "app" / "app.py"), default_timeout=180).run()
    assert at.title[0].value == "Anime Recommender System"
    at.text_input[0].input("anime similar to Naruto").run()
    assert at.markdown[0].value == "### Recommendations"
    assert FAKE_ANSWER in [m.value for m in at.markdown]
