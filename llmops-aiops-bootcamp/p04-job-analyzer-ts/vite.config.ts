import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The page lives in web/; during development /api calls go to the API server on port 8501.
export default defineConfig({
  root: "web",
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://localhost:8501" } },
  build: { outDir: "../dist/web", emptyOutDir: true },
});
