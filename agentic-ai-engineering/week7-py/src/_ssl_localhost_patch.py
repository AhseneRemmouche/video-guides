"""Windows/uv workaround used only when the model server is plain-HTTP localhost.

Some uv-managed CPython builds on Windows abort with
"OPENSSL_Uplink ... no OPENSSL_Applink" the moment anything loads CA
certificates (httpx does this when the OpenAI client is created). Ollama on
http://localhost never uses TLS, so we switch certificate loading off.
llm.py imports this module ONLY for http://localhost URLs; with a real https
provider nothing is patched. On a normal machine you can delete this file.
"""
import ssl


def _noop(*args, **kwargs):
    return None


ssl.SSLContext.load_default_certs = _noop
ssl.SSLContext.load_verify_locations = _noop
ssl.SSLContext.set_default_verify_paths = _noop


def _plain_context(*args, **kwargs):
    # A bare client context. It is never used for a real handshake here,
    # because every request goes to plain-HTTP localhost.
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


ssl.create_default_context = _plain_context
ssl._create_default_https_context = _plain_context
