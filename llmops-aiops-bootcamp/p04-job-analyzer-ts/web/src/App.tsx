// The page: the same pieces as src/ui/ui.py (header, sidebar key, two uploaders, results).
import { useEffect, useState } from "react";

type Result = {
  overall_score: number;
  selected: boolean;
  skill_scores: Record<string, number>;
  strengths: string[];
  missing_skills: string[];
};
type Config = { label: string; keyName: string; keyInEnv: boolean };

export default function App() {
  const [config, setConfig] = useState<Config | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [resume, setResume] = useState<File | null>(null);
  const [jd, setJd] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    fetch("/api/config").then((r) => r.json()).then(setConfig).catch(() => setError("API server not reachable"));
  }, []);

  const needsKey = config !== null && config.keyName !== "none" && !config.keyInEnv && !apiKey;

  async function analyze() {
    setError("");
    setResult(null);
    if (!resume || !jd) {
      setError("Please upload both Resume and JD");
      return;
    }
    const form = new FormData();
    form.append("apiKey", apiKey);
    form.append("resume", resume);
    form.append("jd", jd);
    setBusy(true);
    try {
      const response = await fetch("/api/analyze", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) setError(data.error ?? "Analysis failed");
      else setResult(data);
    } catch {
      setError("API server not reachable");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h2>API Key configuration</h2>
        <label>
          {config?.label ?? "Model"} API Key Here
          <input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
        </label>
        {config?.keyInEnv && <p className="hint">A key is also set on the server (.env).</p>}
      </aside>

      <main className="main">
        <h1>Evolvue Job Analyzer</h1>
        <p className="caption">Resume vs JD Analyzer</p>
        <hr />

        {needsKey ? (
          <div className="box warning">Please enter the {config?.label} API key first</div>
        ) : (
          <>
            <h3>Upload Resume</h3>
            <input type="file" accept=".pdf,.txt" onChange={(e) => setResume(e.target.files?.[0] ?? null)} />
            <h3>Upload Job Description</h3>
            <input type="file" accept=".pdf,.txt" onChange={(e) => setJd(e.target.files?.[0] ?? null)} />
            <p>
              <button onClick={analyze} disabled={busy}>
                {busy ? "Analyzing Resume...." : "Analyze Resume and JD"}
              </button>
            </p>
          </>
        )}

        {error && <div className="box error">{error}</div>}
        {result && <Results result={result} />}
      </main>
    </div>
  );
}

function Results({ result }: { result: Result }) {
  const line = (s: string) => <li key={s}>{s} ({result.skill_scores[s]}/10)</li>;
  return (
    <section>
      <hr />
      <h3>Analysis Results</h3>
      <h2>Score: {result.overall_score}/100</h2>
      {result.selected ? (
        <div className="box success">Candidate is shortlisted</div>
      ) : (
        <div className="box error">Candidate rejected..</div>
      )}
      <h3>Strengths</h3>
      {result.strengths.length ? <ul>{result.strengths.map(line)}</ul> : <p>No strong skills in the resume</p>}
      <h3>Areas of Improvements</h3>
      {result.missing_skills.length ? <ul>{result.missing_skills.map(line)}</ul> : <p>No major skill gaps found</p>}
    </section>
  );
}
