from flipkart.data_converter import DataConverter


def test_every_row_becomes_one_document():
    docs = DataConverter("data/flipkart_product_review.csv").convert()
    assert len(docs) == 450                      # 450 reviews, as the presenter sees in Astra DB
    first = docs[0]
    assert first.metadata == {"product_name": "BoAt Rockerz 235v2 with ASAP charging Version 5.0 Bluetooth Headset"}
    assert first.page_content.startswith("1-more flexible")


def test_only_nine_products_all_headsets():
    docs = DataConverter("data/flipkart_product_review.csv").convert()
    names = {d.metadata["product_name"] for d in docs}
    assert len(names) == 9
    assert all("Headset" in n for n in names)
