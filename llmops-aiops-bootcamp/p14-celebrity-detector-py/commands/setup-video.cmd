REM Lecture 232, Windows Command Prompt (as in the video)
mkdir "Celebrity Detector and QA System"
cd "Celebrity Detector and QA System"
code .
python -m venv venv
venv\Scripts\activate
mkdir templates static app app\utils
type nul > app\__init__.py
type nul > app\utils\__init__.py
pip install -e .
