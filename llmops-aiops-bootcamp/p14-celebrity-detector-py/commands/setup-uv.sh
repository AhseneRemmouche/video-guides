# Runs today, with uv (macOS / Linux / Windows Git Bash)
mkdir -p celebrity-detector && cd celebrity-detector
code .
mkdir -p templates static app/utils
touch app/__init__.py app/utils/__init__.py
uv venv --python 3.12          # creates .venv
uv pip install -e .            # reads setup.py -> requirements.txt
