// Browser side: asks our server for the video details, then for the insights, and draws them.
const $ = (id) => document.getElementById(id);
let metadata = null;

function showError(message) {
  $("error").textContent = message;
  $("error").hidden = !message;
}

async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

// textContent (never innerHTML) so text from YouTube or the model cannot inject HTML
function line(parent, label, text) {
  const p = document.createElement("p");
  const b = document.createElement("strong");
  b.textContent = label;
  p.append(b, " " + text);
  parent.append(p);
}

$("url").addEventListener("change", async () => {
  showError("");
  $("details").hidden = $("results").hidden = true;
  if (!$("url").value) return;
  try {
    metadata = await post("/api/metadata", { url: $("url").value });
    const facts = $("facts");
    facts.replaceChildren();
    line(facts, "Title:", metadata.title);
    line(facts, "Creator:", metadata.author);
    line(facts, "Views:", String(metadata.views));
    line(facts, "Duration:", `${Math.floor(metadata.duration / 60)} minutes`);
    $("thumb").src = metadata.thumbnail_url;
    $("details").hidden = false;
  } catch (e) {
    showError(e.message);
  }
});

$("generate").addEventListener("click", async () => {
  showError("");
  $("generate").disabled = true;
  $("generate").textContent = "Analyzing with AI.....";
  try {
    const data = await post("/api/insights", {
      metadata,
      apiKey: $("apiKey").value,
      provider: $("provider").value,
    });
    $("tags").replaceChildren(...data.tags.map((t) => Object.assign(document.createElement("span"), { textContent: t })));
    $("hashtags").textContent = data.tags.map((t) => `#${t}`).join(" ");
    $("audience").textContent = data.audience;
    $("timestamps").replaceChildren();
    data.timestamps.forEach((ts) => line($("timestamps"), `${ts.time} -`, ts.description));
    $("flaws").replaceChildren();
    data.flaws.forEach((f) => {
      line($("flaws"), "Issue:", f.issue);
      line($("flaws"), "Why It Hurts:", f.why_it_hurts);
      line($("flaws"), "Fix:", f.fix);
    });
    $("results").hidden = false;
  } catch (e) {
    showError(e.message);
  } finally {
    $("generate").disabled = false;
    $("generate").textContent = "Generate Insights";
  }
});

$("copy").addEventListener("click", async () => {
  $("hashtags").hidden = false;
  await navigator.clipboard?.writeText($("hashtags").textContent).catch(() => {});
});
