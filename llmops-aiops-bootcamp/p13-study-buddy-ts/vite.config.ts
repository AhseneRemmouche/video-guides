// The page lives in web/. In development Vite (port 5173) forwards /api to the API on port 8501.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  root: "web",
  plugins: [react()],
  server: { proxy: { "/api": `http://localhost:${process.env.API_PORT ?? 8501}` } },
  build: { outDir: "dist", emptyOutDir: true },
});
