import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { AnimeRecommendationPipeline } from "./pipeline.ts";

const PAGE = readFileSync(new URL("../public/index.html", import.meta.url), "utf-8");

// One pipeline for the whole server, created once (what @st.cache_resource does in the Streamlit app)
export function makeServer(pipeline: AnimeRecommendationPipeline): Server {
  return createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(PAGE);
    } else if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok");
    } else if (req.method === "POST" && req.url === "/api/recommend") {
      let body = "";
      for await (const chunk of req) body += chunk;
      try {
        const { query } = JSON.parse(body) as { query?: string };
        if (!query?.trim()) {
          res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: "empty query" }));
          return;
        }
        const answer = await pipeline.recommend(query);
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ answer }));
      } catch (e) {
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ error: String(e) }));
      }
    } else {
      res.writeHead(404).end("not found");
    }
  });
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 8501);
  makeServer(new AnimeRecommendationPipeline()).listen(port, "0.0.0.0", () => {
    console.log(`Anime recommender on http://localhost:${port}`);
  });
}
