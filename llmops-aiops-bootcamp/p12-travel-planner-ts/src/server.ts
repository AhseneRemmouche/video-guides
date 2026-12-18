// The Streamlit page of app.py, rebuilt as a tiny Node web server: GET / serves the form, POST /api/itinerary plans.
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PORT } from "./config.js";
import { TravelPlanner } from "./core/planner.js";

const PAGE = readFileSync(fileURLToPath(new URL("../public/index.html", import.meta.url)), "utf8");

export function makeServer(): Server {
  return createServer(async (req, res) => {
    if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(PAGE);
      return;
    }
    if (req.method === "GET" && req.url === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok");
      return;
    }
    if (req.method === "POST" && req.url === "/api/itinerary") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const { city = "", interests = "" } = JSON.parse(body || "{}") as { city?: string; interests?: string };
      if (!city.trim() || !interests.trim()) {
        res.writeHead(400, { "content-type": "application/json" })
          .end(JSON.stringify({ warning: "Please fill City or Interest to move forward" }));
        return;
      }
      try {
        const planner = new TravelPlanner();
        planner.setCity(city);
        planner.setInterests(interests);
        const itinerary = await planner.createItinerary();
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ itinerary }));
      } catch (e) {
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ error: String(e) }));
      }
      return;
    }
    res.writeHead(404).end("not found");
  });
}

// Start listening only when this file is run directly (tests import makeServer instead).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  makeServer().listen(PORT, "0.0.0.0", () => console.log(`AI Travel Planner on http://localhost:${PORT}`));
}
