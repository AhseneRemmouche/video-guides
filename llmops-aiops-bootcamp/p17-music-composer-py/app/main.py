import os
from langchain_core.prompts import ChatPromptTemplate
from langchain_groq import ChatGroq


def make_llm(temperature=0.7):
    # Not in the video: LLM_PROVIDER=claude uses Anthropic instead of Groq
    if os.getenv("LLM_PROVIDER", "groq").lower() == "claude":
        from langchain_anthropic import ChatAnthropic
        # The model thinks before it answers; low effort keeps that short, and max_tokens
        # leaves room for thinking plus the answer (1000 was used up by thinking alone)
        return ChatAnthropic(
            model=os.getenv("CLAUDE_MODEL", "claude-haiku-5-5"),
            max_tokens=4000,
            output_config={"effort": "low"},
        )
    return ChatGroq(
        temperature=temperature,
        api_key=os.getenv("GROQ_API_KEY"),
        model=os.getenv("GROQ_MODEL", "openai/gpt-oss-20b"),
    )


class MusicLLM:
    def __init__(self, temperature=0.7, llm=None):
        self.llm = llm or make_llm(temperature)

    def _ask(self, template, **values):
        chain = ChatPromptTemplate.from_template(template) | self.llm
        # .text joins the text blocks (Claude can answer with a list of blocks; .content would then be a list)
        return chain.invoke(values).text.strip()

    def generate_melody(self, user_input):
        return self._ask(
            "Generate a melody based on this input: {input}. Represent it as a space seperated notes (eg., C4 D4 E4). "
            "Output only the notes.",
            input=user_input,
        )

    def generate_harmony(self, melody):
        return self._ask(
            "Create harmony chords for this melody: {melody}. Format: C4-E4-G4 F4-A4-C5. Output only the chords.",
            melody=melody,
        )

    def generate_rythm(self, melody):
        return self._ask(
            "Suggest rhythm durations (in beats) for this melody: {melody}. Format: 1.0 0.5 0.5 2.0. "
            "Output only the numbers.",
            melody=melody,
        )

    def adapt_style(self, style, melody, harmony, rhythm):
        return self._ask(
            "Adapt to {style} style: \n Melody: {melody}\nHarmony: {harmony}\n Rhythm: {rhythm}\nOutput single string summary",
            style=style, melody=melody, harmony=harmony, rhythm=rhythm,
        )
