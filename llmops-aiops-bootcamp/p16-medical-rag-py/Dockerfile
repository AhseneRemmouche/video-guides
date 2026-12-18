## Parent image (the Python version of uv.lock)
FROM python:3.12-slim

## Essential environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1

## uv from its official image (no pip, no build tools needed)
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /bin/

## Work directory inside the docker container
WORKDIR /app

## Install the locked dependencies first (layer cached until pyproject.toml or uv.lock change;
## --no-cache keeps uv's 1.3 GB download cache out of the image)
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-cache

## Copy the code and the PDF(s)
COPY . .
ENV PATH="/app/.venv/bin:$PATH"

## Build the FAISS index inside the image (also downloads MiniLM once, at build time)
RUN python -m app.components.data_loader && test -f vectorstore/db_faiss/index.faiss

## Expose only flask port
EXPOSE 5000

## Run the Flask app
CMD ["python", "-m", "app.application"]
