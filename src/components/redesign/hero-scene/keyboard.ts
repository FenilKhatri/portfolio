/** One key, centred on (x, z) in keyboard space, `w` wide and `d` deep. */
export type Key = { x: number; z: number; w: number; d: number };

/**
 * Lays out rows of keys (each key's width in key units) so every row spans
 * exactly `width`, rows stack back to front with the given depths, and the
 * whole block is centred on the origin. `gap` separates keys and rows.
 */
export function layoutKeys(rows: number[][], width: number, rowDepths: number[], gap: number): Key[] {
  const total = rowDepths.reduce((sum, d) => sum + d, 0) + gap * (rowDepths.length - 1);
  const keys: Key[] = [];
  let z = -total / 2;
  rows.forEach((row, r) => {
    const d = rowDepths[r];
    const units = row.reduce((sum, u) => sum + u, 0);
    const scale = (width + gap) / units;
    let x = -width / 2;
    for (const u of row) {
      const w = u * scale - gap;
      keys.push({ x: x + w / 2, z: z + d / 2, w, d });
      x += u * scale;
    }
    z += d + gap;
  });
  return keys;
}

/** A laptop keyboard: function row, four letter rows and the bottom row with the space bar. */
export const LAPTOP_ROWS: number[][] = [
  Array<number>(14).fill(1),
  [...Array<number>(13).fill(1), 1.6],
  [1.6, ...Array<number>(13).fill(1)],
  [1.85, ...Array<number>(11).fill(1), 1.85],
  [2.35, ...Array<number>(10).fill(1), 2.35],
  [1, 1, 1, 1.3, 5.4, 1.3, 1, 1, 1, 1],
];
