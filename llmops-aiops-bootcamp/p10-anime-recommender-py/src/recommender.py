from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough
from langchain_groq import ChatGroq
from src.prompt_template import get_anime_prompt

def format_docs(docs):
    # the "stuff" step: glue the retrieved rows into one context string
    return "\n\n".join(doc.page_content for doc in docs)

class AnimeRecommender:
    def __init__(self,retriever,api_key:str,model_name:str):
        self.llm = ChatGroq(api_key=api_key,model=model_name,temperature=0)
        self.prompt = get_anime_prompt()

        # Runs today: the same "retrieve, stuff, ask" chain as RetrievalQA, written with LCEL
        self.qa_chain = (
            {"context": retriever | format_docs, "question": RunnablePassthrough()}
            | self.prompt
            | self.llm
            | StrOutputParser()
        )

    def get_recommendation(self,query:str):
        result = self.qa_chain.invoke(query)
        return result
