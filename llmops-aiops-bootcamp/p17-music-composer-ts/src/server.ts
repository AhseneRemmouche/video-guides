import { createApp } from "./app.ts";

const port = Number(process.env.PORT ?? 8501);
createApp().listen(port, "0.0.0.0", () => {
  console.log(`AI Music Composer on http://localhost:${port}`);
});
