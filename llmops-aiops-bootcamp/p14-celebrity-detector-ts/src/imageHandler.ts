// Port of app/utils/image_handler.py: find the largest frontal face, draw a green box, return JPEG bytes.
// OpenCV.js (OpenCV compiled to WebAssembly) runs the same Haar cascade; sharp decodes and encodes the JPEG.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import cvModule from "@techstark/opencv-js";

export type FaceBox = [x: number, y: number, w: number, h: number];

const CASCADE = fileURLToPath(new URL("../models/haarcascade_frontalface_default.xml", import.meta.url));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let ready: Promise<{ cv: any; faceCascade: any }> | undefined;

// OpenCV.js starts asynchronously: wait once, then load the cascade file into its virtual file system
export function openCv() {
  ready ??= (async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let cv: any = cvModule;
    if (cv instanceof Promise) cv = await cv;
    else if (!cv.Mat) await new Promise<void>((resolve) => { cv.onRuntimeInitialized = () => resolve(); });
    cv.FS_createDataFile("/", "face.xml", readFileSync(CASCADE), true, false, false);
    const faceCascade = new cv.CascadeClassifier();
    if (!faceCascade.load("face.xml")) throw new Error("could not load " + CASCADE);
    return { cv, faceCascade };
  })();
  return ready;
}

export async function processImage(imageBytes: Buffer): Promise<{ bytes: Buffer; faceBox: FaceBox | null }> {
  const { cv, faceCascade } = await openCv();

  // bytes -> RGBA pixels (the Python version: np.frombuffer + cv2.imdecode)
  const { data, info } = await sharp(imageBytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const img = cv.matFromImageData({ data: new Uint8ClampedArray(data), width: info.width, height: info.height });
  const gray = new cv.Mat();
  cv.cvtColor(img, gray, cv.COLOR_RGBA2GRAY);

  const faces = new cv.RectVector();
  faceCascade.detectMultiScale(gray, faces, 1.1, 5);
  try {
    if (faces.size() === 0) return { bytes: imageBytes, faceBox: null };

    let largest = faces.get(0);
    for (let i = 1; i < faces.size(); i++) {
      const r = faces.get(i);
      if (r.width * r.height > largest.width * largest.height) largest = r;
    }
    const { x, y, width: w, height: h } = largest;
    cv.rectangle(img, new cv.Point(x, y), new cv.Point(x + w, y + h), [0, 255, 0, 255], 3); // RGBA green

    const jpeg = await sharp(Buffer.from(img.data), { raw: { width: info.width, height: info.height, channels: 4 } })
      .jpeg()
      .toBuffer();
    return { bytes: jpeg, faceBox: [x, y, w, h] };
  } finally {
    img.delete(); gray.delete(); faces.delete(); // WebAssembly memory is not garbage-collected
  }
}
