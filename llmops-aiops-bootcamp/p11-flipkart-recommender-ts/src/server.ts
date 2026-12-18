import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? 5000);
const app = await createApp();
app.listen(port, "0.0.0.0", () => console.log(`Running on http://0.0.0.0:${port}`));
