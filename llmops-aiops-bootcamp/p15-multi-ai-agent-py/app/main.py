import subprocess
import sys
import threading
import time
from dotenv import load_dotenv
from app.common.logger import get_logger
from app.common.custom_exception import CustomException

logger=get_logger(__name__)

load_dotenv()

def run_backend():
    try:
        logger.info("starting backend service..")
        subprocess.run([sys.executable, "-m", "uvicorn" , "app.backend.api:app" , "--host" , "127.0.0.1" , "--port" , "9999"], check=True)
    except Exception as e:
        logger.error("Problem with backend service")
        raise CustomException("Failed to start backend" , e)

def run_frontend():
    try:
        logger.info("Starting Frontend service")
        subprocess.run([sys.executable, "-m", "streamlit" , "run" , "app/frontend/ui.py"],check=True)
    except Exception as e:
        logger.error("Problem with frontend service")
        raise CustomException("Failed to start frontend" , e)

if __name__=="__main__":
    try:
        threading.Thread(target=run_backend, daemon=True).start()
        time.sleep(2)
        run_frontend()

    except CustomException as e:
        logger.exception(f"CustomException occured : {str(e)}")
