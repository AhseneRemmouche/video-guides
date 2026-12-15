"""Day 5 - multimodal (image + audio) with Claude + Gemini (no OpenAI key).

The course draws with DALL-E 3, speaks with OpenAI tts-1 and listens with
Whisper. This version:
  - answers with the Claude tool loop from Day 4 (ticket prices);
  - artist(city)     -> Gemini image model. Image models have NO free tier:
                        they need billing on the Google AI Studio project,
                        otherwise the call fails with 429 (we catch that);
  - talker(message)  -> Gemini text-to-speech (free tier), a ready WAV file;
  - transcribe(path) -> Gemini speech-to-text (free tier), Whisper's job.
Files are written to the outputs/ folder.
"""

import base64
from pathlib import Path

from google import genai
from google.genai import types

from common_claude import GEMINI_MODEL, MODEL, banner, get_claude, get_gemini, text_of
from day4_tools_claude import MAX_TOKENS, SYSTEM, get_ticket_price, tools

claude = get_claude()
gemini = get_gemini()

IMAGE_MODEL = "gemini-3.1-flash-image"
TTS_MODEL = "gemini-3.8-flash-lite-tts"
OUT_DIR = Path(__file__).resolve().parent.parent / "outputs"


def chat(message):
    """The Day 4 tool loop; also returns the cities the tool was asked about."""
    messages = [{"role": "user", "content": message}]
    cities = []
    response = claude.messages.create(
        model=MODEL, max_tokens=MAX_TOKENS, system=SYSTEM, messages=messages, tools=tools
    )
    while response.stop_reason == "tool_use":
        messages.append({"role": "assistant", "content": response.content})
        results = []
        for block in response.content:
            if block.type == "tool_use":
                city = block.input["destination_city"]
                cities.append(city)
                results.append(
                    {"type": "tool_result", "tool_use_id": block.id, "content": get_ticket_price(city)}
                )
        messages.append({"role": "user", "content": results})
        response = claude.messages.create(
            model=MODEL, max_tokens=MAX_TOKENS, system=SYSTEM, messages=messages, tools=tools
        )
    return text_of(response), cities


def artist(city):
    """Gemini image generation: returns (image bytes, mime type)."""
    # One attempt only: on a 429 the SDK would otherwise wait for the server's
    # Retry-After header before retrying, which can be many hours.
    one_try = genai.Client(http_options={"api_version": "v1beta", "retry_options": {"attempts": 1}})
    interaction = one_try.interactions.create(
        model=IMAGE_MODEL,
        input=f"An image representing a vacation in {city}, showing tourist spots and "
        f"everything unique about {city}, in a vibrant pop-art style",
    )
    return base64.b64decode(interaction.output_image.data), interaction.output_image.mime_type


def talker(message):
    """Gemini text-to-speech: returns WAV bytes (24 kHz mono, header included)."""
    interaction = gemini.interactions.create(
        model=TTS_MODEL,
        input=[{"type": "user_input", "content": [{"type": "text", "text": message}]}],
        response_format={"type": "audio"},
        generation_config={"speech_config": [{"voice": "Charon"}]},  # deep, like "onyx"
    )
    return base64.b64decode(interaction.output_audio.data)


def transcribe(path):
    """Gemini speech-to-text: the audio goes inline next to the instruction."""
    response = gemini.models.generate_content(
        model=GEMINI_MODEL,
        contents=[
            "Transcribe this audio exactly.",
            types.Part.from_bytes(data=Path(path).read_bytes(), mime_type="audio/wav"),
        ],
    )
    return response.text


def main():
    banner("Day 5 - multimodal: Claude answers, Gemini draws, speaks and listens")
    OUT_DIR.mkdir(exist_ok=True)

    reply, cities = chat("How much is a ticket to London?")
    print(f"Assistant ({MODEL}): {reply}")

    print(f"\n--- artist: {IMAGE_MODEL} ---")
    if cities:
        try:
            image, mime = artist(cities[0])
            image_path = OUT_DIR / ("day5_city." + mime.split("/")[-1])
            image_path.write_bytes(image)
            print(f"Wrote {image_path.name} ({len(image)} bytes)")
        except Exception as e:  # no billing on the project -> 429 RESOURCE_EXHAUSTED
            print(f"[image skipped] {type(e).__name__}: {str(e)[:160]}")
            print("Image models need billing enabled on the Google AI Studio project.")
    else:
        print("No city was looked up, so there is nothing to draw.")

    print(f"\n--- talker: {TTS_MODEL} ---")
    wav = talker(reply)
    wav_path = OUT_DIR / "day5_reply.wav"
    wav_path.write_bytes(wav)
    print(f"Wrote {wav_path.name} ({len(wav)} bytes, starts with {wav[:4]!r})")

    print(f"\n--- transcribe: {GEMINI_MODEL} ---")
    print(transcribe(wav_path))


if __name__ == "__main__":
    main()
