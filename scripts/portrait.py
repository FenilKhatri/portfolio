"""
Makes the two pictures of the portrait from one cut-out photo (a PNG with a transparent background):

  public/work/fenil.webp       the photo, as sharp as it is
  public/work/fenil-dots.webp  what the dots need to know about it: red says how bright a place is,
                               green where his outline runs, blue how far it stands out towards the viewer

  python3 scripts/portrait.py cut-out.png
"""
import sys

import cv2
import numpy as np

KEEP = 1460  # rows of the photo that are used, from the top: down to the crossed arms
DOTS = 0.6  # size of the map for the dots

photo = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)[:KEEP]
cv2.imwrite("public/work/fenil.webp", photo, [cv2.IMWRITE_WEBP_QUALITY, 88])

small = cv2.resize(photo, None, fx=DOTS, fy=DOTS, interpolation=cv2.INTER_AREA).astype(np.float32) / 255
alpha = small[..., 3]
solid = cv2.GaussianBlur(alpha, (0, 0), 1.2)
light = small[..., :3] @ np.array([0.114, 0.587, 0.299], np.float32)

# brightness: skin, glasses and smile keep their detail, hair and shirt stay dark
wide = cv2.GaussianBlur(light * alpha, (0, 0), 26) / np.maximum(cv2.GaussianBlur(alpha, (0, 0), 26), 0.05)
fine = light - cv2.GaussianBlur(light, (0, 0), 5)
tone = np.clip((light - 0.075) / 0.55, 0, 1) ** 0.9 * 0.85 + np.clip(fine * 2.4, -0.25, 0.5) + np.clip(light - wide, 0, 1) * 0.35
tone = np.clip(tone, 0.03, 1) * (solid > 0.5)

# the outline: a band just inside the edge
inside = cv2.distanceTransform((solid > 0.5).astype(np.uint8), cv2.DIST_L2, 5)
rim = np.exp(-(((inside - 1.6) / 1.9) ** 2)) * (solid > 0.5)
rim[-3:] = 0  # the photo ends there, he doesn't

# depth: a body as round as its outline allows, with the relief of the face on it
rows = np.arange(small.shape[0], dtype=np.float32)[:, None]
reach = np.interp(rows, [270, 640], [95, 200]).astype(np.float32)
r = np.clip(inside / reach, 0, 1)
depth = np.sqrt(1 - (1 - r) ** 2) * reach / 200
depth = cv2.GaussianBlur(depth, (0, 0), 5) + cv2.GaussianBlur(np.clip(tone, 0, 0.7), (0, 0), 3) * 0.06
depth = np.clip(depth / depth.max(), 0, 1) * (solid > 0.5)

cv2.imwrite("public/work/fenil-dots.webp", (np.dstack([depth, rim, tone]) * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
print(photo.shape, small.shape)
