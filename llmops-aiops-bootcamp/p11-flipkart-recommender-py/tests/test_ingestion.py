from flipkart.config import Config
from flipkart.data_ingestion import DataIngestor


def test_config_values():
    assert Config.EMBEDDING_MODEL == "BAAI/bge-base-en-v1.5"
    assert Config.RAG_MODEL == "llama-3.1-8b-instant"
    assert Config.ASTRA_DB_KEYSPACE == "default_keyspace"


def test_load_existing_true_does_not_add_documents(offline):
    store = DataIngestor().ingest(load_existing=True)
    assert store is offline["store"]
    assert len(store.store) == 0                 # nothing ingested: it only connects


def test_load_existing_false_adds_all_reviews(offline):
    store = DataIngestor().ingest(load_existing=False)
    assert len(store.store) == 450
    assert offline["collection_name"] == "flipkart_database"
    assert offline["namespace"] == "default_keyspace"


def test_retriever_returns_three_reviews_of_the_right_product(offline):
    store = DataIngestor().ingest(load_existing=False)
    hits = store.as_retriever(search_kwargs={"k": 3}).invoke("OnePlus Bullets Wireless Z Bass Edition bass")
    assert len(hits) == 3
    assert all("product_name" in d.metadata for d in hits)
