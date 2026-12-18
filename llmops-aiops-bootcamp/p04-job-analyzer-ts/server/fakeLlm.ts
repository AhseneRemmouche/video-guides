// A fake model for tests and offline demos (LLM_PROVIDER=fake): no key, no network, no cost.
// It answers the two prompts of agent.ts the way a real model would.
import type { Chat } from "./agent.js";

const VOCAB = ["Python", "NumPy", "Pandas", "Scikit-learn", "PyTorch", "TensorFlow", "Docker",
  "Kubernetes", "MLflow", "Kubeflow", "Prometheus", "Grafana", "AWS", "GCP"];

export function makeFakeChat(fenced = false): Chat {
  return async (prompt) => {
    let answer: string;
    if (prompt.includes("Extract only technical skills")) {
      const jd = prompt.split("\n\n").pop()!.toLowerCase();
      answer = JSON.stringify(VOCAB.filter((s) => jd.includes(s.toLowerCase())));
    } else {
      const skill = /proficiency in "([^"]+)"/.exec(prompt)![1];
      const resume = prompt.toLowerCase().split("resume:")[1].split("return only")[0];
      answer = JSON.stringify({ skill, score: resume.includes(skill.toLowerCase()) ? 9 : 1 });
    }
    return fenced ? "```json\n" + answer + "\n```" : answer;
  };
}
