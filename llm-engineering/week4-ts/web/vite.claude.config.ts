import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Claude edition of the page: same dev proxy to the Hono API (npx tsx server/index_claude.ts),
// but it builds index_claude.html into web/dist-claude, which server/index_claude.ts serves.
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  server: { port: 5173, open: "/index_claude.html", proxy: { "/api": "http://localhost:8788" } },
  build: {
    outDir: "dist-claude",
    emptyOutDir: true,
    rollupOptions: { input: "index_claude.html" },
  },
});
