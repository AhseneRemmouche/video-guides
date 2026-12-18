"""Fake LLM clients and a fake GitHub App key, so no paid API is ever called."""
import json
from types import SimpleNamespace

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa

DIFF = '''diff --git a/test_code.py b/test_code.py
new file mode 100644
--- /dev/null
+++ b/test_code.py
@@ -0,0 +1,4 @@
+def calculate(a,b):
+    password = "admin123"
+    result = eval(a+b)
+    return result
'''

# one canned finding per agent, chosen from words in the system prompt
CANNED = {
    "static analysis": {"file": "test_code.py", "line": 1, "severity": "info", "message": "Parameters a and b have unclear names."},
    "security scanner": {"file": "test_code.py", "line": 3, "severity": "error", "message": "eval() on input allows code injection."},
    "code style": {"file": "test_code.py", "line": 1, "severity": "warning", "message": "Missing space after comma in the parameter list."},
    "architecture": {"file": "test_code.py", "line": 2, "severity": "warning", "message": "Hardcoded credential inside business logic."},
}


def reply_for(system_prompt: str) -> str:
    for key, finding in CANNED.items():
        if key in system_prompt:
            return "```json\n" + json.dumps([finding]) + "\n```"   # fenced, like real models often answer
    return "[]"


class FakeOpenAI:
    """Looks like openai.OpenAI(): client.chat.completions.create(...).choices[0].message.content"""
    def __init__(self):
        self.calls = []
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    def _create(self, model, messages, **kw):
        self.calls.append({"model": model, "messages": messages})
        content = reply_for(messages[0]["content"])
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])


class FakeAnthropic:
    """Looks like anthropic.Anthropic(): client.messages.create(...).content[i].text"""
    def __init__(self):
        self.calls = []
        self.messages = SimpleNamespace(create=self._create)

    def _create(self, model, max_tokens, system, messages, **kw):
        assert "temperature" not in kw and max_tokens >= 1000
        self.calls.append({"model": model, "system": system})
        return SimpleNamespace(
            content=[SimpleNamespace(type="text", text=reply_for(system))],
            usage=SimpleNamespace(input_tokens=120, output_tokens=40),
        )


def rsa_private_key_pem() -> tuple[str, object]:
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL,
                            serialization.NoEncryption()).decode()
    return pem, key.public_key()
