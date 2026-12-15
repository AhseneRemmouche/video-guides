"""
Week 5 - Ingestion step (Claude version).

Load the knowledge/*.md docs, split them into overlapping chunks,
embed each chunk locally and free with a HuggingFace sentence-transformers
model, and persist the vectors into a local Chroma vector store.
(Claude has no embeddings API, so this step needs no key at all.)

Run:  uv run python src/ingest_claude.py
"""
from config_claude import (
    EMBED_MODEL,
    KNOWLEDGE_DIR,
    CHROMA_DIR,
    COLLECTION_NAME,
    CHUNK_SIZE,
    CHUNK_OVERLAP,
)

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_chroma import Chroma


def load_documents() -> list[Document]:
    """Load every .md file under knowledge/ as a LangChain Document."""
    documents: list[Document] = []
    for md_path in sorted(KNOWLEDGE_DIR.glob("*.md")):
        text = md_path.read_text(encoding="utf-8")
        documents.append(
            Document(
                page_content=text,
                metadata={"source": md_path.name},
            )
        )
    print(f"Loaded {len(documents)} documents from {KNOWLEDGE_DIR}")
    for d in documents:
        print(f"  - {d.metadata['source']} ({len(d.page_content)} chars)")
    return documents


def split_documents(documents: list[Document]) -> list[Document]:
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
    )
    chunks = splitter.split_documents(documents)
    print(f"Split into {len(chunks)} chunks "
          f"(chunk_size={CHUNK_SIZE}, chunk_overlap={CHUNK_OVERLAP})")
    return chunks


def build_vectorstore(chunks: list[Document]) -> Chroma:
    # Runs on your CPU; the model (about 90 MB) is downloaded once on the first run.
    embeddings = HuggingFaceEmbeddings(model_name=EMBED_MODEL)

    # Fresh build each time: wipe any existing persisted collection.
    vectorstore = Chroma(
        collection_name=COLLECTION_NAME,
        embedding_function=embeddings,
        persist_directory=str(CHROMA_DIR),
    )
    try:
        vectorstore.delete_collection()
    except Exception:
        pass

    vectorstore = Chroma.from_documents(
        documents=chunks,
        embedding=embeddings,
        collection_name=COLLECTION_NAME,
        persist_directory=str(CHROMA_DIR),
    )
    count = vectorstore._collection.count()
    print(f"Vector store persisted at {CHROMA_DIR} with {count} vectors "
          f"(embedding model: {EMBED_MODEL})")
    return vectorstore


def main() -> None:
    print("=== Insurellm RAG ingestion (local HuggingFace embeddings) ===")
    documents = load_documents()
    chunks = split_documents(documents)
    build_vectorstore(chunks)
    print("Ingestion complete.")


if __name__ == "__main__":
    main()
