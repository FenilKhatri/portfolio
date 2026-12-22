import type { Board } from "./board.ts";
import { snapRect } from "./grid.ts";
import type { Grid, Rect } from "./grid.ts";
import type { Plinth } from "./formations.ts";
import type { StopId } from "./score.ts";

/*
 * What each product's button sets off, played as light on the board.
 * TravelBharat publishes, so its light spreads. ElderNest refunds, so its light comes back.
 * FreshMart serves three people, so its light splits.
 */

export type Beat = {
  /** seconds after the key goes in */
  at: number;
  play?: (board: Board) => void;
  /** how many of the listed steps have happened by now */
  step?: number;
};

export const PROJECT_SEAT = { x: -13, z: 24 } as const;

export const PLINTHS: Record<"eldernest" | "freshmart", Plinth[]> = {
  eldernest: [[27, 20, 9, 8]],
  freshmart: [
    [-3, 21, 8, 7],
    [11, 21, 8, 7],
    [25, 21, 8, 7],
  ],
};

type Path = [number, number][];
const send = (path: Path, speed: number, strength = 1.5) => (b: Board) => b.signal({ x: path[0][0], z: path[0][1], path: path.slice(1), speed, strength, life: 9 });

/** Seconds a signal needs for a path. */
function duration(path: Path, speed: number) {
  let d = 0;
  for (let i = 1; i < path.length; i++) d += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  return d / speed;
}

export function flowFor(id: StopId, grid: Grid, screen: Rect): Beat[] {
  const { x, z } = PROJECT_SEAT;
  const [sx, sz, sw, sd] = screen;
  const right = sx + sw + 1;
  const front = sz + sd + 1;
  const left = sx - 1;
  const back = sz - 1;

  if (id === "travelbharat") {
    // in through the front, round the edge, then out to everyone
    const enter: Path = [[x, z - 6], [x, front]];
    const one: Path = [[x, front], [left, front], [left, back], [sx + sw / 2, back]];
    const two: Path = [[x, front], [right, front], [right, back], [sx + sw / 2, back]];
    const t1 = 0.3;
    const t2 = t1 + 0.95;
    const t3 = t1 + Math.max(duration(one, 66), duration(two, 88)) + 0.1;
    const beats: Beat[] = [
      { at: 0.12, play: send(enter, 34) },
      { at: t1, step: 1, play: send(one, 66) },
      { at: t1, play: send(two, 88) },
      { at: t2, step: 2 },
      { at: t3, step: 3, play: (b) => b.ripple(sx + sw / 2, sz + sd / 2, { amp: 1.6, speed: 62, reach: 48, band: 15, light: 0.9 }) },
    ];
    // it's live: light leaves the screen in every direction
    for (let i = 0; i < 18; i++) {
      const side = i % 4;
      const along = ((i * 0.381966) % 1) * 0.92 + 0.04;
      const from: [number, number] = side === 0 ? [sx + sw * along, back] : side === 1 ? [right, sz + sd * along] : side === 2 ? [sx + sw * along, front] : [left, sz + sd * along];
      const to: [number, number] = side === 0 ? [from[0], grid.far] : side === 1 ? [-grid.left, from[1]] : side === 2 ? [from[0], -grid.far] : [grid.left, from[1]];
      beats.push({ at: t3 + 0.12 + (i % 5) * 0.09, play: send([from, to], 44 + (i % 3) * 8, 1.2) });
    }
    return beats;
  }

  if (id === "eldernest") {
    // out to the caregiver, then all the way round and back to the family
    const [px, pz, pw, pd] = snapRect(grid, PLINTHS.eldernest[0]);
    const care: Path = [[x + 6, z], [px, z]];
    const refund: Path = [[px + pw, z], [right + 3, z], [right + 3, back - 3], [left - 4, back - 3], [left - 4, z], [x - 6, z]];
    const t1 = 0.12 + duration(care, 46);
    const t2 = t1 + 0.8;
    const t3 = t2 + duration(refund, 104);
    return [
      { at: 0.12, step: 1, play: send(care, 46, 1.7) },
      { at: t1, step: 2, play: (b) => (b.flare([px - 1, pz - 1, pw + 2, pd + 2], 1.9), b.ripple(px + pw / 2, pz + pd / 2, { amp: 1.2, reach: 14, band: 9, light: 0.9 })) },
      { at: t2, play: send(refund, 104, 1.7) },
      { at: t3, step: 3, play: (b) => (b.flare([x - 7, z - 7, 14, 14], 2), b.ripple(x, z, { amp: 1.3, reach: 16, band: 9, light: 1 })) },
    ];
  }

  if (id === "freshmart") {
    // one order, three people who need to see it
    const beats: Beat[] = [];
    PLINTHS.freshmart.forEach((p, i) => {
      const [px, pz, pw, pd] = snapRect(grid, p);
      const lane = front + 1.5;
      const path: Path = [[x, z - 6], [x, lane], [px + pw / 2, lane], [px + pw / 2, pz]];
      const t0 = 0.12 + i * 0.5;
      beats.push({ at: t0, play: send(path, 50, 1.7) });
      beats.push({ at: t0 + duration(path, 50), step: i + 1, play: (b) => (b.flare([px - 1, pz - 1, pw + 2, pd + 2], 1.9), b.ripple(px + pw / 2, pz + pd / 2, { amp: 1.1, reach: 12, band: 8, light: 0.8 })) });
    });
    return beats;
  }
  return [];
}
