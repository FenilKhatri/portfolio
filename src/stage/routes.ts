import type { Formation } from "./board.ts";
import { STAIR, stairSeat, TERRACE } from "./formations.ts";
import { cellAt, cellX, cellZ } from "./grid.ts";
import type { Grid } from "./grid.ts";
import { KEY_SIZE } from "./motion.ts";
import type { Seat } from "./motion.ts";
import { clamp, lerp, smoothstep } from "./noise.ts";
import { stopIndex } from "./score.ts";
import type { StopId } from "./score.ts";

/*
 * One cable runs from the first key to the last. At every stop it comes in from the scene before,
 * passes under the key like a string through a bead, and leaves for the scene after. The places
 * below are x and z on the board. Along the cable, u is -1 where it comes in, 0 at the key and 1
 * where it leaves.
 */

type Way = readonly (readonly [x: number, z: number])[];
type Plan = {
  /** from the edge of the scene to the key */
  into?: Way;
  /** from the key to the edge of the scene */
  out?: Way;
};

/** The project scenes share their way in, so the cable lies still while the product changes. */
const TO_PROJECTS: Way = [[6, -53], [0, -38], [-10, -28], [-21, -23], [-24.6, -12], [-23.8, 4], [-25.5, 15], [-21, 21]];

/** Up through the terraces, one layer after the other. */
const UP: Way = [[7, 27], [15, 24], [17.5, 17], [17.5, 9], [17.5, 1], [13, -6], [9, -11], [8.45, -18], [8.45, -25], [8.45, -32], [3, -38], [2, -45], [4, -53]];

/** Up the stairs, across the seat of every step. */
const FLIGHT: Way = [[-73, 22], [-60, 13], [-48, 5], ...[0, 1, 2, 3, 4].flatMap((i) => [[stairSeat(i).x, 0], [stairSeat(i).x + STAIR.w / 2, i % 2 ? -3.5 : 3.5]] as [number, number][]), [58, -7], [74, -14]];
const step = (i: number): Plan => ({ into: FLIGHT.slice(0, 3 + i * 2), out: FLIGHT.slice(4 + i * 2) });

const PLANS: Record<StopId, Plan> = {
  // "live" from the first press: off into the hills
  top: { out: [[17, 14.5], [26, 11.5], [34, 6], [33, -3], [21, -9], [6, -12], [-6, -19], [-3, -29], [11, -38], [15, -53]] },
  intro: { into: [[-32, -53], [-26, -38], [-10, -30], [6, -28], [13, -18], [14, -6], [18, 1]], out: [[29, 12], [33, 22], [24, 31], [12, 38], [10, 53]] },
  travelbharat: { into: TO_PROJECTS, out: [[-6, 28], [6, 29], [20, 25], [34, 28], [45, 39], [47, 53]] },
  eldernest: { into: TO_PROJECTS, out: [[-7, 30], [6, 33], [24, 33], [40, 32], [49, 41], [50, 53]] },
  freshmart: { into: TO_PROJECTS, out: [[-9, 32], [2, 34], [20, 33], [38, 33], [48, 41], [50, 53]] },
  interface: { into: [[-46, 53], [-34, 40], [-20, 33], [-9, 28]], out: UP },
  server: { into: [[-46, 53], [-34, 40], [-20, 33], [-9, 28]], out: UP },
  data: { into: [[-46, 53], [-34, 40], [-20, 33], [-9, 28]], out: UP },
  delivery: { into: [[-46, 53], [-34, 40], [-20, 33], [-9, 28]], out: UP },
  about: { into: [[46, -53], [38, -40], [28, -31], [23.6, -18], [24.4, -2], [26, 10]], out: [[22, 25], [10, 29], [-8, 29], [-24, 33], [-34, 42], [-36, 53]] },
  model: { into: [[-54, 30], [-38, 20], [-20, 16], [-2, 19], [14, 15], [22, 17]], out: [[33, 25], [28, 33], [12, 36], [2, 44], [0, 53]] },
  slices: { into: [[56, 34], [40, 22], [22, 14], [4, 13], [-10, 17], [-17, 15]], out: [[-20, 22], [-8, 27], [10, 26], [26, 32], [34, 42], [34, 53]] },
  // nothing in its way
  speed: { into: [[-26, 53], [-13, 38], [2, 27], [16, 21.4]], out: [[36, 19.7], [54, 19], [73, 18.4]] },
  intent: { into: [[-60, -42], [-44, -26], [-32, -12], [-24, 2], [-18, 8]], out: [[-4, 13], [8, 17], [22, 24], [32, 36], [34, 53]] },
  infolabz: step(0),
  brainybeam: step(1),
  unified: step(2),
  prestious: step(3),
  upmetrics: step(4),
  // down the aisle, and home
  contact: { into: [[-16, -53], [-13, -40], [-3, -30], [4, -20], [3, -8], [-1, 2], [0, 7]] },
};

/** Points along the cable; the middle one is at the key. */
export const POINTS = 97;
export const MIDDLE = (POINTS - 1) / 2;
export const RADIUS = 0.42;

/** From the key's middle to the edge of the hollow under it. The cable hangs free on this stretch. */
const RIM = 6.7;
/** Where the coil lies, measured along the cable from the key. */
const COIL = [8.2, 16.4] as const;

export type Route = {
  /** x, y, z and thickness of each point */
  points: Float32Array;
  /** where the coil begins and ends, in points; on the way in, or out if nothing comes in */
  coil: readonly [number, number];
  /** length of each half in world units */
  into: number;
  out: number;
  /** how far along the light stands: resting here, when the key leaves for the next stop, on arrival from the one before, and coming back from the next */
  light: { rest: number; go: number; come: number; back: number };
};

type Sample = { x: number; z: number; g: number };

/** A smooth line through the places, sampled evenly. */
function trace(way: Way, gap: number): { x: number; z: number }[] {
  const dense: [number, number][] = [];
  for (let i = 0; i < way.length - 1; i++) {
    const [p0, p1, p2, p3] = [way[Math.max(i - 1, 0)], way[i], way[i + 1], way[Math.min(i + 2, way.length - 1)]];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const at = (d: 0 | 1) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t);
      dense.push([at(0), at(1)]);
    }
  }
  dense.push([...way[way.length - 1]]);
  const out = [{ x: dense[0][0], z: dense[0][1] }];
  let left = gap;
  for (let i = 1; i < dense.length; i++) {
    let [x, z] = dense[i - 1];
    let d = Math.hypot(dense[i][0] - x, dense[i][1] - z);
    while (d >= left) {
      x += ((dense[i][0] - x) * left) / d;
      z += ((dense[i][1] - z) * left) / d;
      d -= left;
      out.push({ x, z });
      left = gap;
    }
    left -= d;
  }
  return out;
}

const GAP = 0.5;

/** One half of the cable, from the key outward: where it lies, and the level of the groove it lies in. */
function half(way: Way, seat: Seat, grid: Grid, height: Float32Array): Sample[] {
  const line = trace(way, GAP);
  const level = (x: number, z: number) => {
    const i = cellAt(grid, x, z);
    return i < 0 ? 0 : height[i];
  };
  const raw = line.map(({ x, z }, i) => {
    const a = line[Math.max(i - 1, 0)];
    const b = line[Math.min(i + 1, line.length - 1)];
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [sx, sz] = [(-(b.z - a.z) / d) * 0.8, ((b.x - a.x) / d) * 0.8];
    return Math.min(level(x, z), level(x + sx, z + sz), level(x - sx, z - sz));
  });
  // narrow bumps are cut through, broad steps are climbed
  const reach = 4;
  const window = (v: number[], pick: (...n: number[]) => number) => v.map((_, i) => pick(...v.slice(Math.max(0, i - reach), i + reach + 1)));
  const ground = window(window(raw, Math.min), Math.max);
  return line.map(({ x, z }, i) => ({ x, z, g: i * GAP < RIM ? seat.floor : ground[i] }));
}

/** Presses a groove into the landscape and lets light stand in it. */
function carve(grid: Grid, f: Formation, line: Sample[], glow: number) {
  const reach = 3.4;
  const width = Math.max(0.78, grid.pitch * 0.62);
  const near = new Map<number, { d: number; g: number }>();
  line.forEach(({ x, z, g }, i) => {
    if (i * GAP < RIM - 0.4) return;
    for (let dz = -reach; dz <= reach; dz += grid.pitch * 0.9) {
      for (let dx = -reach; dx <= reach; dx += grid.pitch * 0.9) {
        const cell = cellAt(grid, x + dx, z + dz);
        if (cell < 0) continue;
        const d = Math.hypot(cellX(grid, cell) - x, cellZ(grid, cell) - z);
        const was = near.get(cell);
        if (d < reach && (!was || d < was.d)) near.set(cell, { d, g });
      }
    }
  });
  for (const [cell, { d, g }] of near) {
    if (f.slot && f.rect) {
      const [x, z] = [cellX(grid, cell), cellZ(grid, cell)];
      if (x > f.rect[0] && x < f.rect[0] + f.rect[2] && z > f.rect[1] && z < f.rect[1] + f.rect[3]) continue;
    }
    if (d < width) f.height[cell] = Math.min(f.height[cell], g - 0.45);
    f.light[cell] += glow * Math.exp(-((d / 1.7) ** 2));
  }
}

/** Lays the cable over a stop's landscape, which makes way for it. */
export function layRoute(id: StopId, seat: Seat, grid: Grid, f: Formation): Route {
  const plan = PLANS[id];
  const points = new Float32Array(POINTS * 4);
  const lengths = { into: 0, out: 0 };
  const under = seat.floor + seat.hover - KEY_SIZE * 0.3;

  for (const side of ["into", "out"] as const) {
    const way = plan[side];
    const sign = side === "into" ? -1 : 1;
    const from: Way = way ? [[seat.x, seat.z], ...(side === "into" ? [...way].reverse() : way)] : [[seat.x, seat.z], [seat.x, seat.z + sign * 0.02]];
    const line = way ? half(from, seat, grid, f.height) : [{ x: seat.x, z: seat.z, g: seat.floor }];
    const length = (line.length - 1) * GAP;
    lengths[side] = length;
    if (way) carve(grid, f, line, side === "into" ? 0.5 : 0.14);

    // it can't drop faster than a rope over an edge
    const y = line.map((s) => s.g - 0.45 + RADIUS * 0.9);
    const drop = GAP * 2.4;
    for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] - drop);
    for (let i = y.length - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - drop);
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < y.length - 1; i++) y[i] = Math.max(line[i].g - 0.45 + RADIUS * 0.7, (y[i - 1] + 2 * y[i] + y[i + 1]) / 4);

    for (let k = side === "into" ? 1 : 0; k <= MIDDLE; k++) {
      const along = (k / MIDDLE) * length;
      const s = Math.min(along / GAP, line.length - 1);
      const i = Math.min(Math.floor(s), line.length - 2);
      const o = (MIDDLE + sign * k) * 4;
      const [a, b, t] = line.length > 1 ? [i, i + 1, s - i] : [0, 0, 0];
      points[o] = lerp(line[a].x, line[b].x, t);
      points[o + 1] = lerp(y[a], y[b], t);
      points[o + 2] = lerp(line[a].z, line[b].z, t);
      // across the hollow it hangs up to the key
      const hang = 1 - smoothstep(0, RIM + 1.2, along);
      if (way) points[o + 1] = lerp(points[o + 1], under, hang * hang);
      else points[o + 1] = under;
      points[o + 3] = way ? 1 - smoothstep(0.94, 1, k / MIDDLE) : 0;
    }
  }

  const lead = plan.into ? -1 : 1;
  const reach = plan.into ? lengths.into : lengths.out;
  const coil = COIL.map((d) => MIDDLE + lead * (d / reach) * MIDDLE).sort((a, b) => a - b);
  return { points, coil: [coil[0], coil[1]], ...lengths, light: light(id, plan, lengths) };
}

/** How far along a half the cable passes a place. */
function passes(way: Way, seat: Way[number], place: (x: number, z: number) => boolean): number {
  const line = trace([seat, ...way], GAP);
  const i = line.findIndex((p) => place(p.x, p.z));
  return i < 0 ? 1 : i / (line.length - 1);
}

function light(id: StopId, plan: Plan, lengths: { into: number; out: number }): Route["light"] {
  // the first key is live before anyone touches it
  if (id === "top") return { rest: 0.3, go: 1, come: 0, back: 1 };
  const usual = { rest: 0, go: plan.out ? 1 : 0, come: plan.into ? -1 : 0, back: plan.out ? 1 : 0 };
  const layer = stopIndex(id) - stopIndex("interface");
  if (layer >= 0 && layer < TERRACE.count) {
    // it climbs one terrace with every stop
    const upTo = (n: number) => passes(UP, [0, 24], (_, z) => z < TERRACE.front - TERRACE.deep * n + 2.5);
    const rest = upTo(layer + 1);
    return { rest, go: layer === TERRACE.count - 1 ? 1 : upTo(layer + 2), come: layer ? rest - 0.05 : -1, back: layer === TERRACE.count - 1 ? 1 : upTo(layer + 2) };
  }
  const stair = stopIndex(id) - stopIndex("infolabz");
  if (stair >= 0 && stair < STAIR.count && plan.out && lengths.out) {
    // it reaches the next step before the key does
    const next = stairSeat(stair + 1).x;
    const go = stair === STAIR.count - 1 ? 1 : passes(plan.out, [stairSeat(stair).x, 0], (x) => x > next - 1);
    return { rest: 0, go, come: stair ? -0.02 : -1, back: go };
  }
  return usual;
}

/** Where the light should stand for a scroll position `f` stops past the key's own stop, going `way`. */
export function lightAt({ light: l }: Route, f: number, way: 1 | -1): number {
  if (f >= 0) return lerp(l.rest, l.go, smoothstep(0, 1, clamp(f / 0.34, 0, 1)));
  return way > 0 ? l.rest : lerp(l.rest, l.come, smoothstep(0, 1, clamp(-f / 0.34, 0, 1)));
}
