"""Topic 4: agentic RAG (grade, rewrite the query, retry) and multi-agent RAG
(specialist retriever agents + a synthesizer), with ChromaDB and local embeddings.

Run:  uv run python src/agentic_rag.py
"""
import chromadb

from llm import ask, ask_json, embed

POLICY_DOCS = [
    "Returns: customers may return any item within 30 days of delivery for a full refund.",
    "Opened electronics can be returned within 14 days, minus a 10% restocking fee.",
    "Refunds are paid to the original payment method within 5 business days.",
    "Furniture over 25 kg is collected from the customer's home for a 40 euro fee.",
    "Warranty: all products carry a 2-year manufacturer warranty against defects.",
]
PRODUCT_DOCS = [
    "The Aero laptop weighs 1.2 kg, has 16 GB RAM and a 14-inch screen. Price 1200 euros.",
    "The Studio headphones offer noise cancelling and 30 hours of battery. Price 150 euros.",
    "The Oak desk weighs 32 kg and measures 140 x 70 cm. Price 300 euros.",
    "The Flex chair weighs 12 kg, has adjustable arms and lumbar support. Price 120 euros.",
]

db = chromadb.EphemeralClient()  # in memory; use PersistentClient(path=...) to keep it


def make_collection(name: str, docs: list[str]):
    # embedding_function=None: we pass our own vectors (nomic-embed-text via Ollama).
    collection = db.get_or_create_collection(name, embedding_function=None)
    collection.add(ids=[f"{name}-{i}" for i in range(len(docs))],
                   documents=docs, embeddings=embed(docs))
    return collection


policies = make_collection("policies", POLICY_DOCS)
products = make_collection("products", PRODUCT_DOCS)


def retrieve(collection, query: str, k: int = 2) -> list[str]:
    result = collection.query(query_embeddings=embed([query]), n_results=k)
    return result["documents"][0]


# ---------------------------------------------------------------- agentic RAG
def grade(question: str, chunks: list[str]) -> bool:
    """Ask the model: do these chunks actually contain the answer?"""
    verdict = ask_json(
        f"Question: {question}\nRetrieved text:\n" + "\n".join(chunks)
        + '\nDoes the retrieved text contain the facts needed to answer? '
          'Reply as JSON: {"relevant": true or false, "reason": "..."}'
    )
    print(f"    grade: {verdict}")
    return bool(verdict.get("relevant"))


def rewrite(question: str, chunks: list[str]) -> str:
    return ask(
        f"This search query did not find the answer: {question}\n"
        f"It found only: {chunks}\n"
        "Rewrite it as a short search query using the words a store policy document "
        "would use. Reply with the new query only."
    ).strip().strip('"')


def agentic_rag(question: str, max_tries: int = 3) -> str:
    query = question
    for attempt in range(1, max_tries + 1):
        chunks = retrieve(policies, query)
        print(f"  try {attempt} query={query!r}\n    got: {chunks}")
        if grade(question, chunks):
            return ask(f"Answer using only this text:\n{chunks}\n\nQuestion: {question}")
        if attempt < max_tries:
            query = rewrite(query, chunks)  # reflect, reformulate, retry
    return "I could not find this in the documents."


# ---------------------------------------------------------------- multi-agent RAG
def retriever_agent(name: str, focus: str, collection, question: str) -> str:
    """A specialist: searches only its own source and reports what it found."""
    chunks = retrieve(collection, question, k=2)
    report = ask(
        f"You are the {name} specialist. Your job: {focus}\n"
        f"Using only these documents:\n{chunks}\n"
        f"Report every fact from them that touches this question, with exact numbers: {question}"
    )
    print(f"  [{name} agent] {report.strip()[:220]}")
    return report


def multi_agent_rag(question: str) -> str:
    reports = {
        "policy": retriever_agent("store policy", "report the return rules, time limits and fees.",
                                  policies, question),
        "product": retriever_agent("product catalogue", "report the product's specifications "
                                   "(weight, size, price), even if they seem unrelated.", products, question),
    }
    return ask(
        "You are the synthesizer. Combine the specialists' reports into one decision. "
        "Apply each policy rule to the product facts (for example compare weights to limits).\n"
        + "\n".join(f"{k} report: {v}" for k, v in reports.items())
        + f"\n\nQuestion: {question}\nGive the decision and the reasons in 2-3 sentences."
    )


if __name__ == "__main__":
    print("########## Agentic RAG ##########")
    q = "I opened my headphones last week and don't like them. Can I send them back, and what does it cost?"
    print("Q:", q)
    print("A:", agentic_rag(q))

    print("\n########## Multi-agent RAG ##########")
    q = "I want to return the Oak desk I bought 10 days ago. Will I pay a collection fee?"
    print("Q:", q)
    print("A:", multi_agent_rag(q))
