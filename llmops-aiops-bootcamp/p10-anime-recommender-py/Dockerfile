## Parent image: Python 3.12, the same version as .python-version
FROM python:3.12-slim

## Essential environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_NO_CACHE=1

## uv, copied from its official image
COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

## Work directory inside the docker container
WORKDIR /app

## Packages first (a cached layer); on Linux torch comes from the CPU-only index (pyproject.toml)
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

## Copy the code and the data, then install the project itself
COPY . .
RUN uv sync --frozen --no-dev

## Build the vector store inside the image (downloads all-MiniLM-L6-v2 once, at build time)
RUN uv run --no-sync python pipeline/build_pipeline.py

# Used PORTS
EXPOSE 8501

# Run the app
CMD ["uv", "run", "--no-sync", "streamlit", "run", "app/app.py", "--server.port=8501", "--server.address=0.0.0.0", "--server.headless=true"]
