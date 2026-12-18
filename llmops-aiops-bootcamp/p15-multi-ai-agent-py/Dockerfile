## Parent image (3.12: the version the project is tested with)
FROM python:3.12-slim

## Essential environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

## Work directory inside the docker container
WORKDIR /app

## uv, copied from its official image (replaces pip install -e .)
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /usr/local/bin/uv

## Dependencies first, so a code change does not reinstall them
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

## Then the code (.dockerignore keeps .env, .venv and logs out)
COPY . .
RUN uv sync --frozen --no-dev

# Used PORTS (documentation only: ECS port mappings or docker run -p publish them)
EXPOSE 8501
EXPOSE 9999

# Run the app
CMD ["python", "app/main.py"]
