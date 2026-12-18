// Draw a cartoon face with OpenCV.js and save it as JPEG: a test image for the Haar cascade.
//   npm run make-face   (writes samples/face.jpg)
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";
import { openCv } from "../src/imageHandler.js";

export async function cartoonFace(size = 400): Promise<Buffer> {
  const { cv } = await openCv();
  const s = (f: number) => Math.round(size * f);
  const c = Math.floor(size / 2);
  const img = new cv.Mat(size, size, cv.CV_8UC4, [200, 200, 200, 255]);           // grey background (RGBA)
  cv.ellipse(img, new cv.Point(c, c), new cv.Size(s(0.3), s(0.38)), 0, 0, 360, [210, 175, 150, 255], -1); // head
  for (const dx of [-1, 1]) {
    const ex = c + dx * s(0.12);
    cv.ellipse(img, new cv.Point(ex, c - s(0.08)), new cv.Size(s(0.07), s(0.035)), 0, 0, 360, [40, 40, 40, 255], -1); // eye
    cv.line(img, new cv.Point(ex - s(0.08), c - s(0.16)), new cv.Point(ex + s(0.08), c - s(0.16)), [50, 50, 50, 255], s(0.025)); // brow
  }
  cv.line(img, new cv.Point(c, c - s(0.04)), new cv.Point(c, c + s(0.1)), [170, 140, 120, 255], s(0.02)); // nose
  cv.ellipse(img, new cv.Point(c, c + s(0.2)), new cv.Size(s(0.1), s(0.03)), 0, 0, 360, [120, 60, 60, 255], -1); // mouth
  const blurred = new cv.Mat();
  cv.GaussianBlur(img, blurred, new cv.Size(0, 0), size / 100);                      // soft edges
  const jpeg = await sharp(Buffer.from(blurred.data), { raw: { width: size, height: size, channels: 4 } }).jpeg().toBuffer();
  img.delete(); blurred.delete();
  return jpeg;
}

if (process.argv[1]?.endsWith("makeFace.ts")) {
  const out = process.argv[2] ?? "face.jpg";
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, await cartoonFace());
  console.log("wrote", out);
}
