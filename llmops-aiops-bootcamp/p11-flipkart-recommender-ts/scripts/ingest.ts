// Same job as `python -m flipkart.data_ingestion`: fill the Astra DB collection once.
import { DataIngestor } from "../src/dataIngestion.js";

await new DataIngestor().ingest(false);
console.log("Ingested data/flipkart_product_review.csv into flipkart_database");
