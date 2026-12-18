"""Run the course's code (repo bad8648, pinned requirements) with a fake LLM instead of Groq.
Usage, from the project root:  python run_video_fake.py   (no API key, no network calls)"""
import os, shutil, sys, warnings
sys.path.insert(0, os.getcwd())
warnings.simplefilter("default")          # show deprecation warnings once each

from langchain_core.language_models.fake_chat_models import FakeListChatModel
import src.recommender as rec

prompts = []
class Fake(FakeListChatModel):
    def _call(self, messages, stop=None, run_manager=None, **kw):
        prompts.append("\n".join(str(m.content) for m in messages))
        return super()._call(messages, stop=stop, run_manager=run_manager, **kw)

rec.ChatGroq = lambda **kw: (print("ChatGroq called with", sorted(kw)), Fake(responses=["1. Fake Anime ..."]))[1]

from pipeline.build_pipeline import main as build
from src.vector_store import VectorStoreBuilder
from pipeline.pipeline import AnimeRecommendationPipeline

shutil.rmtree("chroma_db", ignore_errors=True)
build()
n1 = VectorStoreBuilder("").load_vector_store()._collection.count()
build()
n2 = VectorStoreBuilder("").load_vector_store()._collection.count()
print("rows in vector store after 1st build:", n1, "after 2nd build:", n2)

p = AnimeRecommendationPipeline()
print("answer:", p.recommend("anime similar to Naruto"))
print("rows stuffed into the prompt:", prompts[-1].count("combined_info: Title:"))
print("titles in context:", [l.split(" Overview:")[0].replace("combined_info: Title: ", "")
                             for l in prompts[-1].splitlines() if l.startswith("combined_info:")])
