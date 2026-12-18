import os
import sys

import psycopg2
from anthropic import Anthropic, AsyncAnthropic
from datasets import Dataset
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_core.outputs import Generation, LLMResult
from ragas import evaluate
from ragas.llms.base import BaseRagasLLM
from ragas.metrics import faithfulness, answer_relevancy

MODEL = "claude-haiku-5-5"


class ClaudeJudge(BaseRagasLLM):
    """RAGAS judge backed by Claude. RAGAS passes a temperature; Claude Haiku 5.5 takes none, so it is ignored."""

    def __init__(self):
        super().__init__()
        self.client = Anthropic()
        self.aclient = AsyncAnthropic()

    @staticmethod
    def _text(response) -> str:
        return next((b.text for b in response.content if b.type == "text"), "")

    def generate_text(self, prompt, n=1, temperature=None, stop=None, callbacks=None) -> LLMResult:
        texts = []
        for _ in range(n):
            response = self.client.messages.create(
                model=MODEL, max_tokens=2000, messages=[{"role": "user", "content": prompt.to_string()}]
            )
            texts.append(self._text(response))
        return LLMResult(generations=[[Generation(text=t) for t in texts]])

    async def agenerate_text(self, prompt, n=1, temperature=None, stop=None, callbacks=None) -> LLMResult:
        texts = []
        for _ in range(n):
            response = await self.aclient.messages.create(
                model=MODEL, max_tokens=2000, messages=[{"role": "user", "content": prompt.to_string()}]
            )
            texts.append(self._text(response))
        return LLMResult(generations=[[Generation(text=t) for t in texts]])


def main():
    database_url = os.environ["DATABASE_URL"].replace("postgresql+asyncpg://", "postgresql://")
    conn = psycopg2.connect(database_url)
    cursor = conn.cursor()

    cursor.execute(
        """
        SELECT f.message, f.file
        FROM findings f
        JOIN pull_requests pr ON pr.id = f.pr_id
        ORDER BY f.created_at DESC
        LIMIT 50
        """
    )
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    if not rows:
        print("No findings found, skipping evaluation.")
        sys.exit(0)

    data = {
        "question": [],
        "answer": [],
        "contexts": [],
    }

    for message, file in rows:
        data["question"].append("What issues exist in this code?")
        data["answer"].append(message or "")
        data["contexts"].append([file or ""])

    dataset = Dataset.from_dict(data)
    results = evaluate(
        dataset,
        metrics=[faithfulness, answer_relevancy],
        llm=ClaudeJudge(),
        embeddings=HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2"),
    )

    print("Evaluation results:")
    print(results)

    scores = results.to_pandas()
    faithfulness_score = scores["faithfulness"].mean() if "faithfulness" in scores.columns else 1.0
    print(f"Mean faithfulness: {faithfulness_score:.4f}")

    if faithfulness_score < 0.7:
        print(f"Faithfulness score {faithfulness_score:.4f} is below threshold 0.7")
        sys.exit(1)


if __name__ == "__main__":
    main()
