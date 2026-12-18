FROM python:3.11-slim
WORKDIR /app
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu \
    "ragas==0.1.21" "langchain-openai==0.1.25" psycopg2-binary "datasets==4.0.0" "pyarrow==19.0.1" \
    "anthropic==2.21.0" "sentence-transformers==6.3.0"
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/all-MiniLM-L6-v2')"
COPY scripts/evaluate.py .
CMD ["python", "evaluate.py"]
