// Start: prove who we are to SPIRE first, then accept traffic.
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { services } from "./services.js";

const spiffeId = await services.spiffeId();
console.log(`[agent] booted with SPIFFE ID ${spiffeId}`);

const port = Number(process.env.PORT ?? 8000);
serve({ fetch: createApp(spiffeId).fetch, port, hostname: "0.0.0.0" });
console.log(`[agent] listening on port ${port}`);
