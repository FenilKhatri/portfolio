/** Index into a list of `n`, wrapping past either end. */
export const wrap = (i: number, n: number) => ((i % n) + n) % n;

/** One rendered card: `key` is its position in an endless strip, `item` the list entry it shows. */
export type Slot = { key: number; item: number; offset: number };

/**
 * The cards within `radius` of `position`. Keys keep counting past the ends of
 * the list, so a card keeps its identity (and animates smoothly) as it moves
 * from slot to slot in either direction.
 */
export function slotsAround(position: number, n: number, radius: number): Slot[] {
  const slots: Slot[] = [];
  for (let offset = -radius; offset <= radius; offset++) {
    slots.push({ key: position + offset, item: wrap(position + offset, n), offset });
  }
  return slots;
}

/** How a card sits at a given offset from the centre. `x` is a share of the card's own width, in %. */
export type Pose = { x: number; rotateY: number; scale: number; opacity: number; dim: number; zIndex: number };

export function cardPose(offset: number, compact = false): Pose {
  const d = Math.min(Math.abs(offset), 2);
  if (d === 0) return { x: 0, rotateY: 0, scale: 1, opacity: 1, dim: 0, zIndex: 10 };
  const side = Math.sign(offset);
  const spread = compact ? 88 : 70;
  return {
    x: side * (spread + (d - 1) * 38),
    rotateY: -side * (36 + (d - 1) * 12),
    scale: 1 - d * 0.15,
    opacity: d >= 2 ? 0 : 1,
    dim: d === 0 ? 0 : d >= 2 ? 0.8 : 0.55,
    zIndex: 10 - d,
  };
}

/** 1 = next card, -1 = previous, 0 = stay; from a drag's distance (px) and speed (px/s). */
export function swipe(dx: number, vx: number): -1 | 0 | 1 {
  if (dx < -60 || vx < -400) return 1;
  if (dx > 60 || vx > 400) return -1;
  return 0;
}

/** Steps from card `from` to card `to` (of `n`), going whichever way round is shorter. */
export function shortestStep(from: number, to: number, n: number): number {
  const ahead = wrap(to - from, n);
  return ahead > n / 2 ? ahead - n : ahead;
}
