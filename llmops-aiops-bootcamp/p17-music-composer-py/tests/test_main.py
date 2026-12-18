from app.main import MusicLLM, make_llm
from tests.fakes import fake


def test_four_calls_in_order_with_the_right_inputs():
    llm = fake()
    g = MusicLLM(llm=llm)
    melody = g.generate_melody("sad piano")
    harmony = g.generate_harmony(melody)
    rhythm = g.generate_rythm(melody)
    summary = g.adapt_style("Sad", melody, harmony, rhythm)
    assert melody.startswith("C4 D4") and harmony.startswith("C4-E4-G4") and rhythm.startswith("1.0")
    assert summary == "A gentle piece in C major."
    assert len(llm.prompts) == 4
    assert "sad piano" in llm.prompts[0]
    assert melody in llm.prompts[1] and melody in llm.prompts[2]
    assert "Sad style" in llm.prompts[3] and harmony in llm.prompts[3] and rhythm in llm.prompts[3]


def test_answers_are_stripped():
    g = MusicLLM(llm=fake(["  C4 D4 \n"]))
    assert g.generate_melody("x") == "C4 D4"


def test_groq_is_the_default(monkeypatch):
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    monkeypatch.setenv("GROQ_API_KEY", "test-not-a-key")
    llm = make_llm()
    assert type(llm).__name__ == "ChatGroq"
    assert llm.model_name == "openai/gpt-oss-20b" and llm.temperature == 0.7


def test_claude_switch(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "claude")
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-not-a-key")
    llm = make_llm()
    assert type(llm).__name__ == "ChatAnthropic"
    assert llm.model == "claude-haiku-5-5" and llm.max_tokens == 4000
    assert llm.output_config == {"effort": "low"}
