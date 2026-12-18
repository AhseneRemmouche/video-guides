// Turn the two sample .txt files into simple one-page PDFs (no extra packages needed).
// npx tsx tools/make-sample-pdfs.ts
import fs from "node:fs";
import path from "node:path";

function pdfBytes(lines: string[]): Buffer {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const stream = Buffer.from("BT /F1 11 Tf 50 790 Td 14 TL " + lines.map((l) => `(${esc(l)}) '`).join(" ") + " ET", "latin1");
  const objects = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
    Buffer.from("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>"),
    Buffer.concat([Buffer.from(`<< /Length ${stream.length} >>\nstream\n`), stream, Buffer.from("\nendstream")]),
    Buffer.from("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"),
  ];
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n")];
  let size = parts[0].length;
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(size);
    const obj = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), body, Buffer.from("\nendobj\n")]);
    parts.push(obj);
    size += obj.length;
  });
  const xref = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`, ...offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`)].join("");
  parts.push(Buffer.from(xref + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`));
  return Buffer.concat(parts);
}

for (const name of fs.readdirSync("samples").filter((f) => f.endsWith(".txt")).sort()) {
  const lines = fs.readFileSync(path.join("samples", name), "utf-8").split(/\r?\n/);
  if (lines.at(-1) === "") lines.pop();
  const out = path.join("samples", name.replace(/\.txt$/, ".pdf"));
  fs.writeFileSync(out, pdfBytes(lines));
  console.log("wrote", path.basename(out));
}
