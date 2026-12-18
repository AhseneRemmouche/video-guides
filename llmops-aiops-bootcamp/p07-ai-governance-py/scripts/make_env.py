"""Creates .env from .env.example and fills the [generated] values with random ones.
Prints names only, never a value. Safe to run again: existing values stay."""
import pathlib
import secrets

root = pathlib.Path(__file__).resolve().parent.parent
env, example = root / ".env", root / ".env.example"
MANUAL = {"OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "OPENMETADATA_ADMIN_PASSWORD"}
PREFIX = {"LANGFUSE_PUBLIC_KEY": "pk-lf-", "LANGFUSE_SECRET_KEY": "sk-lf-"}

lines, made, empty = [], [], []
for line in (env if env.exists() else example).read_text(encoding="utf-8").splitlines():
    name, eq, value = line.partition("=")
    if eq and not line.startswith("#") and not value.strip():
        if name in MANUAL:
            empty.append(name)
        else:
            line = f"{name}={PREFIX.get(name, '')}{secrets.token_hex(16)}"
            made.append(name)
    lines.append(line)
env.write_text("\n".join(lines) + "\n", encoding="utf-8")
print("generated:", ", ".join(made) or "nothing (all set)")
print("still empty, fill in what you use:", ", ".join(empty) or "none")
