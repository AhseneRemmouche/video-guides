"""Week 3 - Day 5: Meeting Minutes pipeline, Claude + Gemini edition (no OpenAI key).

Day 5 combines a frontier model with an open-source one:
  1) Gemini transcribes an audio recording (audio -> text), in place of OpenAI Whisper.
  2) Llama 3.1 8B, 4-bit quantized, turns the transcript into markdown minutes.

Step 2 needs the same 4-bit bitsandbytes + CUDA setup as Day 4, so the full
pipeline CANNOT run on a CPU-only machine. Without arguments this script prints
the steps and the GPU code. With an audio file it runs what a CPU can run:

    uv run python src/minutes_note_claude.py meeting.wav

  * step 1 for real: Gemini speech-to-text (needs GOOGLE_API_KEY), and
  * a CPU stand-in for step 2: Claude Haiku writes the minutes (needs ANTHROPIC_API_KEY).
"""

import sys
import textwrap

CODE = '''\
import os, torch
from google import genai
from google.genai import types
from transformers import (
    AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig, TextStreamer,
)

AUDIO_MODEL = "gemini-3.5-flash-lite"
LLAMA = "meta-llama/Meta-Llama-3.1-8B-Instruct"

# 1) Transcribe audio -> text with Gemini (frontier step, replaces Whisper).
gemini = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))
with open("denver_extract.mp3", "rb") as f:
    audio = f.read()
transcript = gemini.models.generate_content(
    model=AUDIO_MODEL,
    contents=["Transcribe this audio exactly. Reply with the transcript only.",
              types.Part.from_bytes(data=audio, mime_type="audio/mp3")],
).text

# 2) Build the chat messages (system + user with the transcript).
messages = [
    {"role": "system", "content":
        "You are an assistant that produces minutes of meetings from transcripts, "
        "with summary, key discussion points, takeaways and action items with owners, "
        "in markdown."},
    {"role": "user", "content":
        "Below is an extract transcript of a Denver council meeting. Please write "
        "minutes in markdown, including a summary with attendees, location and date; "
        "discussion points; takeaways; and action items with owners.\\n" + transcript},
]

# 3) Open-source step: Llama 3.1 8B, 4-bit quantized (CUDA only), writes minutes.
quant_config = BitsAndBytesConfig(
    load_in_4bit=True, bnb_4bit_use_double_quant=True,
    bnb_4bit_compute_dtype=torch.bfloat16, bnb_4bit_quant_type="nf4")
tokenizer = AutoTokenizer.from_pretrained(LLAMA)
tokenizer.pad_token = tokenizer.eos_token
inputs = tokenizer.apply_chat_template(
    messages, return_tensors="pt", add_generation_prompt=True).to("cuda")
streamer = TextStreamer(tokenizer)
model = AutoModelForCausalLM.from_pretrained(
    LLAMA, device_map="auto", quantization_config=quant_config)
outputs = model.generate(inputs, max_new_tokens=2000, streamer=streamer)
print(tokenizer.decode(outputs[0]))
'''

SYSTEM = ("You are an assistant that produces minutes of meetings from transcripts, "
          "with summary, key discussion points, takeaways and action items with owners, "
          "in markdown.")


def transcribe(path):
    """Step 1 for real: Gemini speech-to-text (free tier)."""
    from google import genai
    from google.genai import types

    gemini = genai.Client()                      # reads GOOGLE_API_KEY
    mime = "audio/mp3" if path.lower().endswith(".mp3") else "audio/wav"
    with open(path, "rb") as f:
        audio = f.read()
    response = gemini.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=["Transcribe this audio exactly. Reply with the transcript only.",
                  types.Part.from_bytes(data=audio, mime_type=mime)],
    )
    return response.text


def write_minutes(transcript):
    """CPU stand-in for the Llama step: Claude Haiku writes the minutes."""
    import anthropic

    claude = anthropic.Anthropic()               # reads ANTHROPIC_API_KEY
    response = claude.messages.create(
        model="claude-haiku-5-5",
        max_tokens=2000,
        system=SYSTEM,
        messages=[{"role": "user", "content":
                   "Below is an extract transcript of a meeting. Please write minutes in "
                   "markdown, including a summary with attendees, location and date; "
                   "discussion points; takeaways; and action items with owners.\n" + transcript}],
    )
    return next(b.text for b in response.content if b.type == "text")


def main():
    if len(sys.argv) > 1:
        from dotenv import load_dotenv
        load_dotenv(override=True)
        transcript = transcribe(sys.argv[1])
        print("--- Transcript (Gemini) ---")
        print(transcript)
        print("--- Minutes (Claude Haiku, CPU stand-in for Llama) ---")
        print(write_minutes(transcript))
        return

    print("=" * 70)
    print("Week 3 Day 5: Gemini -> Llama meeting-minutes pipeline - NOT RUN (no GPU).")
    print("=" * 70)
    print(textwrap.dedent("""
        The pipeline, step by step:
          1. Gemini ("gemini-3.5-flash-lite") transcribes an audio file to text.
             (Frontier step; needs GOOGLE_API_KEY, works on the free tier.)
          2. The transcript is wrapped in a system+user chat prompt asking for
             meeting minutes in markdown.
          3. Llama 3.1 8B, loaded 4-bit quantized with bitsandbytes on a CUDA GPU,
             generates the minutes (summary, discussion points, takeaways, action
             items with owners), streamed as it goes.

        Why step 3 is skipped here:
          * It is exactly the Day 4 4-bit setup: bitsandbytes 4-bit kernels +
            .to("cuda") require an NVIDIA GPU.
          * Llama 3.1 is gated (accept Meta's licence + HF token to download).

        Run it on a GPU runtime (e.g. Colab T4) with:
          pip install google-genai transformers accelerate bitsandbytes

        Or run steps 1 + a Claude stand-in for step 3 on this machine:
          uv run python src/minutes_note_claude.py your_audio.wav

        The Day 5 code, Gemini edition:
    """))
    print(CODE)


if __name__ == "__main__":
    main()
