FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# uv installs the exact versions pinned in uv.lock (the course used pip install -e .)
RUN pip install --no-cache-dir uv

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY . .

ENV PATH="/app/.venv/bin:$PATH" \
    APP_FILE=app.py

EXPOSE 8501

# APP_FILE=app_claude.py runs the Claude + Gemini version from the same image
CMD ["sh", "-c", "streamlit run ${APP_FILE} --server.port=8501 --server.address=0.0.0.0 --server.headless=true"]
