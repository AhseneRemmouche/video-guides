import csv

from langchain_core.documents import Document
from langchain_text_splitters import CharacterTextSplitter
from langchain_chroma import Chroma
from langchain_huggingface import HuggingFaceEmbeddings

from dotenv import load_dotenv
load_dotenv()

class VectorStoreBuilder:
    def __init__(self,csv_path:str,persist_dir:str="chroma_db"):
        self.csv_path = csv_path
        self.persist_dir = persist_dir
        self.embedding = HuggingFaceEmbeddings(model_name = "all-MiniLM-L6-v2")

    def build_and_save_vectorstore(self):
        # Runs today: what CSVLoader did, without langchain-community: one Document per row
        with open(self.csv_path, encoding='utf-8', newline='') as f:
            data = [
                Document(
                    page_content="\n".join(f"{k.strip()}: {v.strip()}" for k, v in row.items()),
                    metadata={"source": self.csv_path, "row": i},
                )
                for i, row in enumerate(csv.DictReader(f))
            ]

        splitter = CharacterTextSplitter(chunk_size=1000,chunk_overlap=0)
        texts = splitter.split_documents(data)

        # Runs today: empty the old collection first, so a second build does not add every anime twice
        self.load_vector_store().delete_collection()
        # Runs today: Chroma writes to disk by itself; there is no db.persist() any more
        Chroma.from_documents(texts,self.embedding,persist_directory=self.persist_dir)

    def load_vector_store(self):
        return Chroma(persist_directory=self.persist_dir,embedding_function=self.embedding)
