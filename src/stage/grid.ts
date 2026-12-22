/*
 * The board: a rectangular grid of small square pins.
 * World origin is the middle of the board; x runs right, z runs toward the viewer, y is up.
 * Phones use fewer, larger pins (a bigger pitch), so every formation keeps the same world size.
 */
export type Grid = {
  cols: number;
  rows: number;
  count: number;
  /** world size of one cell */
  pitch: number;
  /** world x of the left edge, world z of the far edge */
  left: number;
  far: number;
};

/** x, z, width, depth in world units */
export type Rect = readonly [x: number, z: number, w: number, d: number];

export function makeGrid(cols: number, rows: number, pitch: number): Grid {
  return { cols, rows, count: cols * rows, pitch, left: (-cols * pitch) / 2, far: (-rows * pitch) / 2 };
}

/** Index of the pin under a world position, or -1 when it's off the board. */
export function cellAt(g: Grid, x: number, z: number): number {
  const c = Math.floor((x - g.left) / g.pitch);
  const r = Math.floor((z - g.far) / g.pitch);
  if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return -1;
  return r * g.cols + c;
}

/** World x and z of a pin's centre. */
export const cellX = (g: Grid, i: number) => g.left + ((i % g.cols) + 0.5) * g.pitch;
export const cellZ = (g: Grid, i: number) => g.far + (Math.floor(i / g.cols) + 0.5) * g.pitch;

/** Moves a rectangle's edges onto the lines between pins, so no pin is half in. */
export function snapRect(g: Grid, [x, z, w, d]: Rect): Rect {
  const line = (v: number, start: number) => start + Math.round((v - start) / g.pitch) * g.pitch;
  const x0 = line(x, g.left);
  const z0 = line(z, g.far);
  return [x0, z0, line(x + w, g.left) - x0, line(z + d, g.far) - z0];
}

export const inRect = ([rx, rz, w, d]: Rect, x: number, z: number, grow = 0) =>
  x > rx - grow && x < rx + w + grow && z > rz - grow && z < rz + d + grow;

/** Distance from a point to a rectangle, 0 inside. */
export function rectDistance([rx, rz, w, d]: Rect, x: number, z: number): number {
  const dx = Math.max(rx - x, x - rx - w, 0);
  const dz = Math.max(rz - z, z - rz - d, 0);
  return Math.hypot(dx, dz);
}
