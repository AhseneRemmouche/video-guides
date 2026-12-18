// Port of templates/index.html. Jinja2 escapes every {{ value }}; esc() does the same here.
export type PageData = { playerInfo: string; resultImgData: string; userQuestion: string; answer: string };

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&#34;").replace(/'/g, "&#39;");
const after = (line: string) => line.slice(line.indexOf(":") + 1).trim(); // line.split(':', 1)[-1].strip()

function infoLines(playerInfo: string): string {
  const out: string[] = [];
  for (const line of playerInfo.split(/\r?\n/)) {
    if (line.includes("**Full Name**")) out.push(`<p><strong class="text-rose-400">Full Name:</strong> ${esc(after(line))}</p>`);
    else if (line.includes("**Profession**")) out.push(`<p><strong class="text-rose-400">Profession:</strong> ${esc(after(line))}</p>`);
    else if (line.includes("**Nationality**")) out.push(`<p><strong class="text-rose-400">Nationality:</strong> ${esc(after(line))}</p>`);
    else if (line.includes("**Famous For**")) out.push(`<p><strong class="text-rose-400">Famous For:</strong> ${esc(after(line))}</p>`);
    else if (line.includes("**Top Achievements**"))
      out.push(`<p><strong class="text-rose-400">Top Achievements:</strong></p>\n<ul class="list-disc list-inside text-rose-200 ml-2">`);
    else if (line.startsWith("  - ")) out.push(`<li>${esc(line.replace("  - ", ""))}</li>`);
  }
  if (playerInfo.includes("**Top Achievements**")) out.push("</ul>");
  return out.join("\n");
}

export function renderPage(d: PageData): string {
  const playerName = (d.playerInfo.split(/\r?\n/)[0] ?? "").split(":").at(-1) ?? "";
  const result = !d.resultImgData ? "" : `
    <div class="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
      <div class="rounded-xl overflow-hidden shadow-lg bg-indigo-900 p-2">
        <img src="data:image/jpeg;base64,${esc(d.resultImgData)}" alt="Detected Celebrity" class="rounded-lg w-full">
      </div>
      <div class="bg-indigo-900 p-6 rounded-xl shadow-md">
        <h2 class="text-2xl font-semibold text-rose-300 mb-4">Detected Info</h2>
        <div class="bg-indigo-950 p-4 rounded-lg border border-indigo-700 space-y-2 text-sm">
${infoLines(d.playerInfo)}
        </div>
        <form method="POST" class="mt-6 space-y-3">
          <input type="hidden" name="player_name" value="${esc(playerName)}">
          <input type="hidden" name="player_info" value="${esc(d.playerInfo)}">
          <input type="hidden" name="result_img_data" value="${esc(d.resultImgData)}">
          <input name="question" placeholder="Ask something about this celebrity..." required class="p-3 w-full bg-indigo-800 border border-indigo-700 rounded-lg text-white text-sm">
          <button type="submit" class="bg-rose-600 hover:bg-rose-700 px-6 py-2 rounded-lg font-medium transition">Ask</button>
        </form>
        ${d.answer ? `<div class="answer-box mt-6 text-rose-200 text-sm"><strong class="text-white">Answer:</strong><br>${esc(d.answer)}</div>` : ""}
      </div>
    </div>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Celebrity Recognition &amp; Q&amp;A</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/static/style.css">
</head>
<body class="bg-gradient-to-br from-indigo-950 to-indigo-900 text-white p-6 font-sans min-h-screen">
  <div class="max-w-5xl mx-auto space-y-8 animate-fadeIn">
    <h1 class="text-4xl font-extrabold text-center text-rose-400 tracking-tight">Celebrity Detector + Q&amp;A</h1>
    <form method="POST" enctype="multipart/form-data" class="flex flex-col items-center gap-4">
      <input type="file" name="image" accept="image/*" required class="p-2 bg-indigo-900 border border-indigo-700 rounded-lg w-full max-w-md text-sm">
      <button type="submit" class="bg-rose-500 hover:bg-rose-600 px-6 py-2 rounded-lg text-black font-semibold shadow-md transition">Detect Celebrity</button>
    </form>${result}
  </div>
</body>
</html>`;
}
