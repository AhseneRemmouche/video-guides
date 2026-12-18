"""Guide addition: the course's CelebrityDetector with Claude or Gemini instead of Groq.

Same class name, same identify() -> (text, name) contract, same prompt and parser,
so routes.py and index.html do not change. LLM_PROVIDER=claude (default here) or gemini.
"""
import base64
import os

PROMPT = """You are a celebrity recognition expert AI. 
Identify the person in the image. If known, respond in this format:

- **Full Name**:
- **Profession**:
- **Nationality**:
- **Famous For**:
- **Top Achievements**:

If unknown, return "Unknown".
"""


class CelebrityDetector:

    def __init__(self, client=None):
        self.provider = os.getenv("LLM_PROVIDER", "claude").strip().lower()
        if self.provider == "gemini":
            self.model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
        else:
            self.model = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")
        self.client = client  # tests pass a fake; real clients are made on first use

    def _claude(self, image_bytes):
        import anthropic
        client = self.client or anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
        r = client.messages.create(
            model=self.model,
            max_tokens=4000,
            messages=[{
                "role": "user",
                "content": [
                    {"type": "image",
                     "source": {"type": "base64", "media_type": "image/jpeg",
                                "data": base64.b64encode(image_bytes).decode()}},
                    {"type": "text", "text": PROMPT},
                ],
            }],
        )
        return next(b.text for b in r.content if b.type == "text")

    def _gemini(self, image_bytes):
        from google import genai
        from google.genai import types
        client = self.client or genai.Client()  # reads GEMINI_API_KEY
        r = client.models.generate_content(
            model=self.model,
            contents=[types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"), PROMPT],
        )
        return r.text or ""

    def identify(self, image_bytes):
        try:
            if self.provider == "gemini":
                result = self._gemini(image_bytes)
            else:
                result = self._claude(image_bytes)
        except Exception as e:  # same fallback as the course: no crash, "Unknown"
            print("vision call failed:", type(e).__name__, e)
            return "Unknown", ""
        return result, self.extract_name(result)

    def extract_name(self, content):
        for line in content.splitlines():
            if line.lower().startswith("- **full name**:"):
                return line.split(":")[1].strip()
        return "Unknown"
