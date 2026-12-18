## Parent image (Runs today: 3.12, the Python the code was written with; the video's 3.10 rejects two f-strings)
FROM python:3.12-slim

## Essential environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

## Work directory inside the docker container
WORKDIR /app

## Installing system dependancies
RUN apt-get update && apt-get install -y \
    build-essential \
    curl \
    && rm -rf /var/lib/apt/lists/*

## Exact package versions first (exported from uv.lock), so this layer is cached between builds
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

## Copying ur all contents from local to app (.dockerignore keeps .env, .venv and tests out)
COPY . .

## Install the project itself (the src package), without touching the pinned packages
RUN pip install --no-cache-dir --no-deps -e .

# Used PORTS
EXPOSE 8501

# Run the app
CMD ["streamlit", "run", "application.py", "--server.port=8501", "--server.address=0.0.0.0","--server.headless=true"]
