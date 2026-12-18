"""Not in the video: show the model the product name next to each review.

By default create_stuff_documents_chain formats each document as just "{page_content}",
so the product title (stored in metadata) never reaches the LLM. A document_prompt fixes that.
"""
from langchain_classic.chains.combine_documents import create_stuff_documents_chain
from langchain_core.documents import Document
from langchain_core.prompts import ChatPromptTemplate, PromptTemplate

from tests.fakes import RecordingChatModel

DOCS = [Document(page_content="Bass is deep, battery lasts a day.",
                 metadata={"product_name": "realme Buds Wireless Bluetooth Headset"})]
PROMPT = ChatPromptTemplate.from_messages([("system", "CONTEXT:\n{context}"), ("human", "{input}")])


def run(**kwargs):
    model = RecordingChatModel(responses=["ok"])
    model.seen = []
    create_stuff_documents_chain(model, PROMPT, **kwargs).invoke({"context": DOCS, "input": "bass?"})
    return model.seen[0][0][1]


def test_default_hides_the_product_name():
    assert "realme Buds" not in run()


def test_document_prompt_shows_it():
    doc_prompt = PromptTemplate.from_template("Product: {product_name}\nReview: {page_content}")
    assert "Product: realme Buds Wireless Bluetooth Headset" in run(document_prompt=doc_prompt)
