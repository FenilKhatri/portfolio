"""
Makes the two pictures of the portrait from one cut-out photo (a PNG with a transparent background):

  public/work/fenil.webp       the photo, as sharp as it is, lit in red from both sides and fading out
                               below his arms. He himself is not changed: only light is added.
  public/work/fenil-dots.webp  what the dots need to know about it: red says how bright a place is,
                               green where his outline runs, blue how far it stands out towards the viewer

  python3 scripts/portrait.py cut-out.png
"""
import sys

import cv2
import numpy as np

KEEP = 1460  # rows of the photo that are used, from the top: down to the crossed arms
DOTS = 0.6  # size of the map for the dots


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


photo = cv2.imread(sys.argv[1], cv2.IMREAD_UNCHANGED)[:KEEP]
high, broad = photo.shape[:2]

# ---------- the light ----------
full = photo.astype(np.float32) / 255
alpha = full[..., 3]
colour = full[..., 2::-1]
light = (colour @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
colour = (colour * 0.88 + light * 0.12) ** 1.08 * np.array([1.08, 1.08, 1.13], np.float32)



def outline(near, far, low):
    """Which way his outline faces, and how close it is: 1 at the edge, 0 some way in."""
    soft = cv2.GaussianBlur(alpha, (0, 0), near)
    gx = np.roll(soft, 2 * near, 1) - np.roll(soft, -2 * near, 1)
    gy = np.roll(soft, 2 * near, 0) - np.roll(soft, -2 * near, 0)
    size = np.sqrt(gx * gx + gy * gy) + 0.02
    return gx / size, gy / size, 1 - smooth(low, 0.98, cv2.GaussianBlur(alpha, (0, 0), far))


def from_sides(nx, ny):
    """How much of the light from the left and from the right arrives."""
    return np.maximum(0, (-nx - 0.35 * ny) / np.hypot(1, 0.35)) + np.maximum(0, (nx - 0.1 * ny) / np.hypot(1, 0.1)) * 0.85


# a thin bright line of light along the edge, and a wide faint one that goes around him
nx, ny, edge = outline(8, 11, 0.5)
colour += np.array([1, 0.17, 0.05], np.float32) * (from_sides(nx, ny) ** 1.4 * edge * 1.25)[..., None] * (0.7 + light * 1.4)
colour += np.array([0.10, 0.13, 0.24], np.float32) * (np.maximum(0, -ny) * edge * 0.8)[..., None]
nx, ny, edge = outline(22, 34, 0.45)
colour += np.array([1, 0.13, 0.04], np.float32) * (from_sides(nx, ny) ** 1.6 * edge * 0.42)[..., None] * (0.35 + light * 2.2)

down = ((np.arange(high, dtype=np.float32) + 0.5) / high)[:, None]
colour *= smooth(0.94, 0.60, down)[..., None]
alpha = alpha * smooth(0.97, 0.78, down)
lit = np.dstack([np.clip(colour[..., ::-1], 0, 1), alpha])
cv2.imwrite("public/work/fenil.webp", (lit * 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])

# ---------- the dots ----------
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
