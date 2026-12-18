import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";

type Row = Record<string, string>;

const quote = (s: string) => `"${s.replaceAll('"', '""')}"`;

export class AnimeDataLoader {
  originalCsv: string;
  processedCsv: string;

  constructor(originalCsv: string, processedCsv: string) {
    this.originalCsv = originalCsv;
    this.processedCsv = processedCsv;
  }

  loadAndProcess(): string {
    const rows: Row[] = parse(readFileSync(this.originalCsv, "utf-8"), {
      columns: true,            // first line = column names
      skip_empty_lines: true,
      relax_column_count: true, // like on_bad_lines='skip': tolerate odd rows...
    });
    // ...then drop them, plus rows with an empty cell (pandas .dropna())
    const header = Object.keys(rows[0] ?? {});
    const clean = rows.filter((r) => header.every((c) => (r[c] ?? "").trim() !== ""));

    const required = ["Name", "Genres", "sypnopsis"];
    const missing = required.filter((c) => !header.includes(c));
    if (missing.length > 0) {
      throw new Error("Missing column  in CSV File");
    }

    const combined = clean.map(
      (r) => "Title: " + r["Name"] + " Overview: " + r["sypnopsis"] + "Genres : " + r["Genres"],
    );

    writeFileSync(this.processedCsv, ["combined_info", ...combined.map(quote)].join("\n") + "\n", "utf-8");
    return this.processedCsv;
  }
}
