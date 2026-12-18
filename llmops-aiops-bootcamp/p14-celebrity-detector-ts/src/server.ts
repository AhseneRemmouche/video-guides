// Port of app/__init__.py + app/routes.py + app.py: one page, two forms, Express instead of Flask.
import express from "express";
import multer from "multer";
import { fileURLToPath } from "node:url";
import { processImage } from "./imageHandler.js";
import { makeDetector, makeQaEngine } from "./providers.js";
import { renderPage } from "./page.js";

type Detector = { identify(b: Buffer): Promise<[string, string]> };
type Qa = { askAboutCelebrity(name: string, q: string): Promise<string> };

export function createApp(celebrityDetector: Detector = makeDetector(), qaEngine: Qa = makeQaEngine()) {
  const app = express();
  const upload = multer({ storage: multer.memoryStorage() }); // the upload stays in memory, like BytesIO
  app.use("/static", express.static(fileURLToPath(new URL("../public", import.meta.url))));

  app.get("/", (_req, res) => {
    res.send(renderPage({ playerInfo: "", resultImgData: "", userQuestion: "", answer: "" }));
  });

  // the question form sends the photo back as base64 text: raise express's 100 kB default
  app.post("/", upload.single("image"), express.urlencoded({ extended: false, limit: "25mb" }), async (req, res, next) => {
    try {
      let playerInfo = "", resultImgData = "", userQuestion = "", answer = "";

      if (req.file) {
        const { bytes, faceBox } = await processImage(req.file.buffer);
        [playerInfo] = await celebrityDetector.identify(bytes);
        if (faceBox !== null) resultImgData = bytes.toString("base64");
        else playerInfo = "No face detected Please try another image";
      } else if (req.body?.question !== undefined) {
        userQuestion = req.body.question;
        const playerName: string = req.body.player_name;
        playerInfo = req.body.player_info;
        resultImgData = req.body.result_img_data;
        answer = await qaEngine.askAboutCelebrity(playerName, userQuestion);
      }
      res.send(renderPage({ playerInfo, resultImgData, userQuestion, answer }));
    } catch (e) {
      next(e);
    }
  });
  return app;
}

// started directly (npm run dev / npm start), not when a test imports createApp
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { process.loadEnvFile(".env"); } catch { /* no .env: use the real environment */ }
  const port = Number(process.env.PORT ?? 5000);
  createApp().listen(port, "0.0.0.0", () => console.log(`Running on http://localhost:${port}`));
}
