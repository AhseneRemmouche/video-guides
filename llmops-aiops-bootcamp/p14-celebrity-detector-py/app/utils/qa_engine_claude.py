"""Guide addition: the course's QAEngine with Claude or Gemini instead of Groq."""
import os


class QAEngine:

    def __init__(self, client=None):
        self.provider = os.getenv("LLM_PROVIDER", "claude").strip().lower()
        if self.provider == "gemini":
            self.model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
        else:
            self.model = os.getenv("CLAUDE_MODEL", "claude-haiku-5-5")
        self.client = client

    def ask_about_celebrity(self, name, question):
        prompt = f"""
                    You are a AI Assistant that knows a lot about celebrities. You have to answer questions about {name} concisely and accurately.
                    Question : {question}
                    """
        try:
            if self.provider == "gemini":
                from google import genai
                client = self.client or genai.Client()
                r = client.models.generate_content(model=self.model, contents=prompt)
                return r.text or "Sorry I couldn't find the answer"
            import anthropic
            client = self.client or anthropic.Anthropic()
            r = client.messages.create(
                model=self.model,
                max_tokens=4000,
                messages=[{"role": "user", "content": prompt}],
            )
            return next(b.text for b in r.content if b.type == "text")
        except Exception as e:
            print("question call failed:", type(e).__name__, e)
            return "Sorry I couldn't find the answer"
