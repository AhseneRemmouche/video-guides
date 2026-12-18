// Port of app/output.py: PDF export, JSON report and the "what changed" diff between similar reports.
import { createHash } from "node:crypto";
import PDFDocument from "pdfkit";
import type { Config } from "./config.js";
import { embed, toVector } from "./embeddings.js";
import { unifiedDiff } from "./memory.js";
import { getPool } from "./pool.js";

export function generatePdf(title: string, content: string): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    const height = doc.page.height;
    doc.font("Helvetica-Bold").fontSize(16).text(title.slice(0, 80), 50, 40, { lineBreak: false });
    doc.font("Helvetica").fontSize(10);
    let y = 80;
    for (const line of content.split("\n")) {
      const pieces = line.length ? line.match(/.{1,95}/g)! : [""]; // same 95-character wrap as the Python
      for (const chunk of pieces) {
        if (y > height - 60) {
          doc.addPage();
          y = 50;
        }
        doc.text(chunk, 50, y, { lineBreak: false });
        y += 14;
      }
    }
    doc.end();
  });
}

export function generateJsonReport(topic: string, report: string, reportId: string, createdAt: Date) {
  return {
    report_id: reportId,
    topic,
    report,
    created_at: createdAt.toISOString(),
    word_count: report.split(/\s+/).filter(Boolean).length,
    checksum: createHash("md5").update(report).digest("hex"),
  };
}

export async function getReportDiff(config: Config, topic: string): Promise<string | null> {
  const embedding = toVector(await embed(topic));
  const { rows } = await getPool().query(
    `SELECT report, created_at FROM reports
     WHERE 1 - (embedding <=> $1::vector) > $2
     ORDER BY created_at DESC LIMIT 2`,
    [embedding, config.ltmDiffThreshold],
  );
  if (rows.length < 2) return null;
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const lines = unifiedDiff(rows[1].report, rows[0].report,
    `previous (${day(rows[1].created_at)})`, `latest (${day(rows[0].created_at)})`);
  if (!lines.length) return "No significant changes since last report.";
  return lines.slice(0, config.ltmDiffLimit * 10).join("\n");
}
