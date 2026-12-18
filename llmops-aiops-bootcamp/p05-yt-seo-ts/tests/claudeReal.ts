// One real call per provider (costs a fraction of a cent).
// Run: npm run claude:real
import { SEOEngineClaude } from "../src/core/seoEngineClaude.js";

const meta = { title: "Learn Docker in 12 Minutes", duration: 725, platform: "Youtube",
               thumbnail_url: "", views: 0, author: "", video_id: "" };
for (const provider of ["claude", "gemini"]) {
  const data = await new SEOEngineClaude(undefined, provider).generate(meta);
  console.log(`${provider}: ${data.tags.length} tags, ${data.timestamps.length} timestamps, ${data.flaws.length} flaws`);
  console.log("  tags:", data.tags.slice(0, 5).join(", "), "...");
}
