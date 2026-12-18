import re

import pytest


@pytest.fixture
def client(offline):
    from flipkart.data_ingestion import DataIngestor
    DataIngestor().ingest(load_existing=False)   # fill the in-memory store once
    import app as app_module
    flask_app = app_module.create_app()
    flask_app.config.update(TESTING=True)
    return flask_app.test_client()


def metric(text, name):
    m = re.search(rf"^{name} ([0-9.e+]+)$", text, re.M)
    return float(m.group(1)) if m else None


def test_home_page_and_counter(client):
    before = metric(client.get("/metrics").get_data(as_text=True), "http_requests_total") or 0.0
    r = client.get("/")
    assert r.status_code == 200
    assert "Flipkart Chatbot" in r.get_data(as_text=True)
    client.get("/")
    after = metric(client.get("/metrics").get_data(as_text=True), "http_requests_total")
    assert after == before + 2                  # only "/" counts; /metrics itself does not


def test_chat_endpoint_returns_plain_text_answer(client):
    r = client.post("/get", data={"msg": "Suggest gaming headphones"})
    assert r.status_code == 200
    assert r.get_data(as_text=True) == "answer 1"


def test_metrics_endpoint_format(client):
    client.post("/get", data={"msg": "hello"})
    r = client.get("/metrics")
    text = r.get_data(as_text=True)
    assert r.status_code == 200
    assert r.mimetype == "text/plain"
    assert "# TYPE http_requests_total counter" in text
    assert "# HELP http_requests_total Total HTTP Request" in text
    assert "http_requests_created" in text       # the client adds a _created sample per counter
    assert metric(text, "predictions_total") >= 1
    assert "python_gc_objects_collected_total" in text   # built-in process/runtime metrics


def test_missing_msg_field_is_a_400(client):
    assert client.post("/get", data={}).status_code == 400
