// The Streamlit page as a React component: sidebar settings, the quiz, the results and a CSV download.
// React keeps the answers in state, so there is nothing like Streamlit's rerun to work around.
import { useState } from "react";
import { evaluateQuiz, resultsToCsv, scorePercentage, type Question, type QuestionType, type Result } from "../../shared/quiz";

export function App() {
  const [questionType, setQuestionType] = useState<QuestionType>("Multiple Choice");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("Medium");
  const [numQuestions, setNumQuestions] = useState(5);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [results, setResults] = useState<Result[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generateQuiz() {
    setBusy(true); setError(""); setResults(null); setQuestions([]);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, questionType, difficulty, numQuestions }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? res.statusText);
      setQuestions(data.questions);
      // like st.radio, an MCQ starts on its first option; a blank starts empty
      setAnswers(data.questions.map((q: Question) => (q.type === "MCQ" ? q.options[0] : "")));
    } catch (e) {
      setError(String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  function setAnswer(i: number, value: string) {
    setAnswers((a) => a.map((old, j) => (j === i ? value : old)));
  }

  function downloadCsv() {
    if (!results) return;
    const url = URL.createObjectURL(new Blob([resultsToCsv(results)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `quiz_results_${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="layout">
      <aside>
        <h2>Quiz Settings</h2>
        <label>Select Question Type
          <select value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)}>
            <option>Multiple Choice</option>
            <option>Fill in the Blank</option>
          </select>
        </label>
        <label>Enter Topic
          <input value={topic} placeholder="Indian History, geography" onChange={(e) => setTopic(e.target.value)} />
        </label>
        <label>Difficulty Level
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option>Easy</option><option>Medium</option><option>Hard</option>
          </select>
        </label>
        <label>Number of Questions
          <input type="number" min={1} max={10} value={numQuestions} onChange={(e) => setNumQuestions(Number(e.target.value))} />
        </label>
        <button onClick={generateQuiz} disabled={busy}>{busy ? "Generating..." : "Generate Quiz"}</button>
      </aside>

      <main>
        <h1>Study Buddy AI</h1>
        {error && <p className="error">{error}</p>}

        {questions.length > 0 && (
          <section>
            <h2>Quiz</h2>
            {questions.map((q, i) => (
              <div key={i} className="question">
                <p><strong>Question {i + 1} : {q.question}</strong></p>
                {q.type === "MCQ"
                  ? q.options.map((opt) => (
                      <label key={opt} className="option">
                        <input type="radio" name={`mcq_${i}`} checked={answers[i] === opt} onChange={() => setAnswer(i, opt)} /> {opt}
                      </label>
                    ))
                  : <input aria-label={`Fill in the blank for Question ${i + 1}`} value={answers[i]} onChange={(e) => setAnswer(i, e.target.value)} />}
              </div>
            ))}
            <button onClick={() => setResults(evaluateQuiz(questions, answers))}>Submit Quiz</button>
          </section>
        )}

        {results && (
          <section>
            <h2>Quiz Results</h2>
            <p>Score : {scorePercentage(results).toFixed(1)}</p>
            {results.map((r) => (
              <div key={r.question_number} className={r.is_correct ? "ok" : "bad"}>
                <p>{r.is_correct ? "Correct" : "Wrong"} · Question {r.question_number} : {r.question}</p>
                {!r.is_correct && <p>Your answer : {r.user_answer}<br />Correct answer : {r.correct_answer}</p>}
              </div>
            ))}
            <button onClick={downloadCsv}>Download Results</button>
          </section>
        )}
      </main>
    </div>
  );
}
