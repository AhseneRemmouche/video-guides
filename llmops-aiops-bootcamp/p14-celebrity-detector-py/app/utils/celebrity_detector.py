import os
import base64
import requests

class CelebrityDetector:

    def __init__(self):
        self.api_key = os.getenv("GROQ_API_KEY")
        self.api_url = "https://api.groq.com/openai/v1/chat/completions"
        # runs today: Groq has shut down Llama 4 Maverick; qwen3.8-27b reads images
        self.model = os.getenv("GROQ_VISION_MODEL", "qwen/qwen3.8-27b")

    def identify(self , image_bytes):
        encoded_image = base64.b64encode(image_bytes).decode()

        headers = {
            "Authorization" : f"Bearer {self.api_key}",
            "Content-Type" : "application/json"
        }

        prompt = {
            "model": self.model,
            "messages": [
                {
                    "role": "user", 
                    "content": [
                        {
                            "type": "text",
                            "text": """You are a celebrity recognition expert AI. 
Identify the person in the image. If known, respond in this format:

- **Full Name**:
- **Profession**:
- **Nationality**:
- **Famous For**:
- **Top Achievements**:

If unknown, return "Unknown".
"""
                        },
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/jpeg;base64,{encoded_image}"
                            }
                        }
                    ]
                }
            ],
            "temperature": 0.3,    
            "max_tokens": 1024,
            "reasoning_effort": "none"   # runs today: qwen3.8 answers directly, no thinking step
        }


        response = requests.post(self.api_url , headers=headers , json=prompt)

        if response.status_code==200:
            result = response.json()['choices'][0]['message']['content']

            name = self.extract_name(result)

            return result , name  

        return "Unknown" , ""  


    def extract_name(self,content):
        for line in content.splitlines():
            if line.lower().startswith("- **full name**:"):
                return line.split(":")[1].strip()

        return "Unknown"    
