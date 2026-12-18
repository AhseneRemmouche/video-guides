import { CustomException } from "./customException.ts";
import { AnimeDataLoader } from "./dataLoader.ts";
import { getLogger } from "./logger.ts";
import { VectorStoreBuilder } from "./vectorStore.ts";

const logger = getLogger("buildPipeline");

export async function main(): Promise<number> {
  try {
    logger.info("Starting to build pipeline...");
    const loader = new AnimeDataLoader("data/anime_with_synopsis.csv", "data/anime_updated.csv");
    const processedCsv = loader.loadAndProcess();
    logger.info("Data  loaded and processed...");

    const vectorBuilder = new VectorStoreBuilder(processedCsv);
    const count = await vectorBuilder.buildAndSaveVectorstore();
    logger.info(`Vector store Built sucesfully.... (${count} rows)`);
    return count;
  } catch (e) {
    logger.error(`Failed to execute pipeline ${String(e)}`);
    throw new CustomException("Error during pipeline ", e);
  }
}

if (import.meta.main) {
  const count = await main();
  console.log(`vector store built: ${count} rows in vector_store/store.json`);
}
