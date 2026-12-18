## Parent image (the course uses python:3.10-slim and pip; this version uses uv and the lock file)
FROM python:3.12-slim

## Essential environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    UV_COMPILE_BYTECODE=1

## uv: copied from its official image
COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /uvx /bin/

## Work directory inside the docker container
WORKDIR /app

## Install the locked dependencies first (this layer is cached while they do not change)
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

## Copy the rest of the project
COPY . .
ENV PATH="/app/.venv/bin:$PATH"

# Used PORTS
EXPOSE 5000

# Run the app
CMD ["python", "app.py"]
