import os
import json

from src.common.logger import get_logger
from src.common.custom_exception import CustomException

# Claude + Gemini twin of seo_engine.py: same prompt, same JSON checks, no OpenAI account needed.
# LLM_PROVIDER=claude (default) uses ANTHROPIC_API_KEY, LLM_PROVIDER=gemini uses GOOGLE_API_KEY.
CLAUDE_MODEL = os.environ.get("CLAUDE_MODEL", "claude-haiku-5-5")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
SYSTEM_PROMPT = "Return ONLY valid JSON. No extra text"


class SEOEngine:
    def __init__(self, api_key: str | None = None, provider: str | None = None):
        self.logger = get_logger(__name__)
        self.provider = (provider or os.environ.get("LLM_PROVIDER", "claude")).lower()
        key_name = "GOOGLE_API_KEY" if self.provider == "gemini" else "ANTHROPIC_API_KEY"
        api_key = api_key or os.environ.get(key_name)
        if not api_key:
            raise CustomException(f"{key_name} not found")

        try:
            if self.provider == "gemini":
                from google import genai
                self.client = genai.Client(api_key=api_key)
            else:
                import anthropic
                self.client = anthropic.Anthropic(api_key=api_key)
            self.logger.info(f"{self.provider} client connected")
        except Exception as e:
            self.logger.error(f"Failed to connect to the {self.provider} client")
            raise CustomException(f"Failed to connect to the {self.provider} client", e)

    def _build_prompt(self, metadata):
        try:
            title = metadata["title"]
            duration = metadata["duration"]
            platform = metadata["platform"]

            minutes = duration // 60

            num_timestamps = min(15, max(5, int(minutes / 2)))

            prompt = f"""
            You MUST respond with VALID JSON ONLY. No extra text.

            The video:
            Title: "{title}"
            Platform: {platform}
            Duration: {duration} seconds

            Return JSON EXACTLY in this format:

            {{
            "tags": ["tag1", ..., "tag35"],
            "audience": "Short paragraph describing the target audience...",
            "timestamps": [
                {{"time": "00:00", "description": "Intro"}},
                ...
            ],
            "flaws": [
                {{
                "issue": "Problem or flaw identified",
                "why_it_hurts": "Why this flaw reduces rank or performance",
                "fix": "Clear actionable improvement"
                }},
                ...
            ]
            }}

            Rules:
            - EXACTLY **35** SEO tags.
            - Generate **{num_timestamps} timestamps**.
            - Generate **2-3 flaws** in the 'flaws' array.
            - Everything MUST be in English.
            """
            return prompt
        except Exception as e:
            self.logger.error("Error while building prompt")
            raise CustomException("Error while building prompt", e)

    def _ask_model(self, prompt):
        if self.provider == "gemini":
            from google.genai import types
            response = self.client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    response_mime_type="application/json",
                ),
            )
            return response.text
        response = self.client.messages.create(
            model=CLAUDE_MODEL,
            max_tokens=4000,  # 35 tags + timestamps + flaws need room; a small limit cuts the JSON
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        )
        return next(b.text for b in response.content if b.type == "text")

    def _parse_json(self, raw_output):
        try:
            return json.loads(raw_output)
        except Exception:
            try:
                start = raw_output.find("{")
                end = raw_output.rfind("}") + 1
                return json.loads(raw_output[start:end])
            except Exception as e:
                raise CustomException("Failed to parse JSON", e)

    def _validate_output(self, data):
        required_keys = ["tags", "audience", "timestamps", "flaws"]
        for key in required_keys:
            if key not in data:
                self.logger.error(f"AI output missing for the {key}")
                raise CustomException(f"AI output missing for the {key}")

    def generate(self, video_metdata: dict):
        try:
            self.logger.info("Starting SEO Insights Generation..")

            prompt = self._build_prompt(video_metdata)

            raw = self._ask_model(prompt).strip()

            self.logger.info("RAW Output genrated")

            data = self._parse_json(raw)

            self._validate_output(data)

            return data

        except Exception as e:
            self.logger.error(f"Unexpected Error at SEO Issights Genration : {str(e)}")
            raise CustomException("Unexpected Error at SEO Issights Genration", e)
