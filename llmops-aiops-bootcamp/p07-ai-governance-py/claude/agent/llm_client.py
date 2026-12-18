"""Claude + Gemini version of agent/llm_client.py (no OpenAI key needed).

The rest of the agent (orchestrator, graph, promote_model) calls
`client.chat.completions.create(model=..., messages=..., tools=..., tool_choice=...)`
and reads `resp.choices[0].message.content` / `.tool_calls`. To keep every
other file unchanged, get_client() returns a small adapter with that same
shape for each provider:

  anthropic -> native Anthropic SDK (messages.create), model claude-haiku-5-5
  gemini    -> native google-genai SDK (models.generate_content)
  groq      -> the OpenAI SDK pointed at Groq, exactly as in the course
               (Groq has a free tier, so it stays the challenger)
"""
import json
import os
import uuid
from types import SimpleNamespace

_KEY_ENV = {"anthropic": "ANTHROPIC_API_KEY", "gemini": "GEMINI_API_KEY", "groq": "GROQ_API_KEY"}


def _need_key(provider: str) -> str:
    env = _KEY_ENV[provider]
    key = os.environ.get(env)
    if not key and provider == "gemini":
        key = os.environ.get("GOOGLE_API_KEY")
    if not key:
        raise RuntimeError(f"{env} is not set - copy .env.example to .env and fill it in")
    return key


def _reply(text, tool_calls):
    """Builds the small part of an OpenAI ChatCompletion the agent reads."""
    message = SimpleNamespace(content=text, tool_calls=tool_calls or None)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


def _tool_call(name: str, args: dict, call_id: str | None = None):
    return SimpleNamespace(
        id=call_id or f"call_{uuid.uuid4().hex[:8]}",
        type="function",
        function=SimpleNamespace(name=name, arguments=json.dumps(args)),
    )


def _split_system(messages: list[dict]) -> tuple[str | None, list[dict]]:
    system = "\n".join(m["content"] for m in messages if m["role"] == "system") or None
    rest = [{"role": m["role"], "content": m["content"]} for m in messages if m["role"] != "system"]
    return system, rest


# --------------------------------------------------------------------------
# Claude (Anthropic SDK)
# --------------------------------------------------------------------------
class _ClaudeCompletions:
    def __init__(self, client):
        self._client = client

    def create(self, model, messages, tools=None, tool_choice=None, **_ignored):
        # **_ignored swallows temperature=...: it is never sent to Claude.
        system, rest = _split_system(messages)
        kwargs = {"model": model, "max_tokens": 4000, "messages": rest}
        if system:
            kwargs["system"] = system
        if tools:
            kwargs["tools"] = [
                {
                    "name": t["function"]["name"],
                    "description": t["function"].get("description", ""),
                    "input_schema": t["function"]["parameters"],
                }
                for t in tools
            ]
        if isinstance(tool_choice, dict):
            kwargs["tool_choice"] = {"type": "tool", "name": tool_choice["function"]["name"]}
        r = self._client.messages.create(**kwargs)
        if r.stop_reason == "refusal":
            return _reply("[the model declined this request]", None)
        text = next((b.text for b in r.content if b.type == "text"), None)
        calls = [_tool_call(b.name, b.input, b.id) for b in r.content if b.type == "tool_use"]
        return _reply(text, calls)


# --------------------------------------------------------------------------
# Gemini (google-genai SDK)
# --------------------------------------------------------------------------
class _GeminiCompletions:
    def __init__(self, client):
        self._client = client

    def create(self, model, messages, tools=None, tool_choice=None, **_ignored):
        from google.genai import types  # noqa: PLC0415

        system, rest = _split_system(messages)
        contents = [
            types.Content(role="model" if m["role"] == "assistant" else "user", parts=[types.Part(text=m["content"])])
            for m in rest
        ]
        config = {"system_instruction": system}
        if tools:
            config["tools"] = [
                types.Tool(
                    function_declarations=[
                        types.FunctionDeclaration(
                            name=t["function"]["name"],
                            description=t["function"].get("description", ""),
                            parameters_json_schema=t["function"]["parameters"],
                        )
                        for t in tools
                    ]
                )
            ]
        if isinstance(tool_choice, dict):
            config["tool_config"] = types.ToolConfig(
                function_calling_config=types.FunctionCallingConfig(
                    mode="ANY", allowed_function_names=[tool_choice["function"]["name"]]
                )
            )
        r = self._client.models.generate_content(
            model=model, contents=contents, config=types.GenerateContentConfig(**config)
        )
        calls = [_tool_call(fc.name, dict(fc.args or {})) for fc in (r.function_calls or [])]
        return _reply(None if calls else r.text, calls)


def get_client(provider: str):
    if provider not in _KEY_ENV:
        raise ValueError(f"unknown provider '{provider}', expected one of {list(_KEY_ENV)}")
    key = _need_key(provider)
    if provider == "groq":
        from openai import OpenAI  # noqa: PLC0415

        return OpenAI(api_key=key, base_url="https://api.groq.com/openai/v1")
    if provider == "anthropic":
        import anthropic  # noqa: PLC0415

        inner = _ClaudeCompletions(anthropic.Anthropic(api_key=key))
    else:
        from google import genai  # noqa: PLC0415

        inner = _GeminiCompletions(genai.Client(api_key=key))
    return SimpleNamespace(chat=SimpleNamespace(completions=inner))


def chat(provider: str, model_id: str, prompt: str, system: str | None = None) -> str:
    """One plain text-in/text-out call (MLflow pyfunc model, demo scripts)."""
    client = get_client(provider)
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})
    kwargs = {} if provider in ("anthropic", "gemini") else {"temperature": 0.2}
    resp = client.chat.completions.create(model=model_id, messages=messages, **kwargs)
    return resp.choices[0].message.content or ""
