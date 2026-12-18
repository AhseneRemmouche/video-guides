import { readFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { Document } from "@langchain/core/documents";

type Row = { product_title: string; review: string };

// Port of flipkart/data_converter.py: one CSV row -> one Document
export class DataConverter {
  constructor(private filePath: string) {}

  convert(): Document[] {
    const rows: Row[] = parse(readFileSync(this.filePath, "utf-8"), { columns: true, skip_empty_lines: true });

    return rows.map(
      (row) => new Document({ pageContent: row.review, metadata: { product_name: row.product_title } }),
    );
  }
}
