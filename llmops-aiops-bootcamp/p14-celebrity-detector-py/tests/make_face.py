"""Draw a cartoon face with OpenCV: a test image for the Haar cascade (no real photo needed).

    uv run python tests/make_face.py samples/face.jpg
"""
import os
import sys

import cv2
import numpy as np


def cartoon_face(size=400):
    img = np.full((size, size, 3), (200, 200, 200), np.uint8)       # grey background (BGR)
    c = size // 2
    cv2.ellipse(img, (c, c), (int(size * .30), int(size * .38)), 0, 0, 360, (150, 175, 210), -1)  # head
    for dx in (-1, 1):
        ex = c + dx * int(size * .12)
        cv2.ellipse(img, (ex, c - int(size * .08)), (int(size * .07), int(size * .035)), 0, 0, 360, (40, 40, 40), -1)  # eye
        cv2.line(img, (ex - int(size * .08), c - int(size * .16)), (ex + int(size * .08), c - int(size * .16)),
                 (50, 50, 50), int(size * .025))                                                  # eyebrow
    cv2.line(img, (c, c - int(size * .04)), (c, c + int(size * .10)), (120, 140, 170), int(size * .02))  # nose
    cv2.ellipse(img, (c, c + int(size * .20)), (int(size * .10), int(size * .03)), 0, 0, 360, (60, 60, 120), -1)  # mouth
    return cv2.GaussianBlur(img, (0, 0), size / 100)                 # soft edges, like a photo


def jpeg_bytes(img):
    ok, buf = cv2.imencode(".jpg", img)
    return buf.tobytes()


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "face.jpg"
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    cv2.imwrite(out, cartoon_face())
    print("wrote", out)
