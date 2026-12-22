import type { Formation } from "./board.ts";
import { cellX, cellZ, inRect, rectDistance, snapRect } from "./grid.ts";
import type { Grid, Rect } from "./grid.ts";
import { clamp, fbm2, hash2, lerp, noise2, smoothstep } from "./noise.ts";

/*
 * Every shape the board takes, written as height and light at a point.
 * World space is about 144 wide and 105 deep, whatever the number of pins.
 */

export type Spot = { x: number; z: number };

type Pin = { h: number; l: number; r: number; g: number; b: number; a: number };
type Extra = { slot?: number; rect?: Rect; swell?: number; traffic?: number; seat?: Spot; seatY?: number; seatHalf?: number };

/** Half the width of the hollow the big key drops into. */
export const SOCKET = 5.3;
const PIT = -2.7;

function build(grid: Grid, extra: Extra, shape: (x: number, z: number, pin: Pin) => void): Formation {
  const n = grid.count;
  const height = new Float32Array(n);
  const light = new Float32Array(n);
  const tint = new Uint8Array(n * 4);
  let tinted = false;
  const { seat, seatY = 0, seatHalf = SOCKET } = extra;
  const pin: Pin = { h: 0, l: 0, r: 0, g: 0, b: 0, a: 0 };
  for (let i = 0; i < n; i++) {
    const x = cellX(grid, i);
    const z = cellZ(grid, i);
    pin.h = pin.l = pin.a = 0;
    shape(x, z, pin);
    if (seat) {
      // the hollow under the key, with light standing in it
      const edge = Math.max(Math.abs(x - seat.x), Math.abs(z - seat.z));
      const d = Math.hypot(x - seat.x, z - seat.z);
      if (edge < seatHalf) {
        pin.h = seatY + PIT;
        pin.l = 1.25;
        pin.a = 0;
      } else if (edge < seatHalf + 1.15) {
        pin.h = Math.max(Math.min(pin.h, seatY + 0.5), seatY - 0.3);
        pin.l = 1.15;
      } else pin.l += 0.42 * Math.exp(-((d / 10.5) ** 2));
    }
    height[i] = pin.h;
    light[i] = pin.l + 0.012;
    if (pin.a > 0) {
      tinted = true;
      tint[i * 4] = pin.r * 255;
      tint[i * 4 + 1] = pin.g * 255;
      tint[i * 4 + 2] = pin.b * 255;
      tint[i * 4 + 3] = pin.a * 255;
    }
  }
  return { height, light, tint: tinted ? tint : undefined, slot: extra.slot ?? 0, rect: extra.rect, swell: extra.swell ?? 0.16, traffic: extra.traffic ?? 8 };
}

/** Pins sit in half steps with a little play, like something assembled by hand. */
const settle = (h: number, x: number, z: number, play = 0.3) => Math.round(h * 2) / 2 + (hash2(Math.floor(x * 7), Math.floor(z * 13)) - 0.5) * play;

const paint = (pin: Pin, r: number, g: number, b: number, a: number) => {
  pin.r = r;
  pin.g = g;
  pin.b = b;
  pin.a = a;
};

/** Opening: hills on the horizon, a clearing around the key. */
export function dusk(grid: Grid, seat: Spot): Formation {
  return build(grid, { seat, swell: 0.2, traffic: 26 }, (x, z, pin) => {
    const d = Math.hypot(x - seat.x, z - seat.z);
    const back = smoothstep(26, -44, z);
    let h = (fbm2(x * 0.05 + 3.1, z * 0.055 + 7.7) - 0.4) * lerp(6, 24, back) * smoothstep(8, 30, d);
    h += 9 * smoothstep(34, 66, x) * smoothstep(10, -34, z) * (0.6 + 0.8 * fbm2(x * 0.09, z * 0.09, 2));
    h += 6 * smoothstep(-44, -70, x) * smoothstep(16, -30, z);
    pin.h = settle(Math.max(h, -1), x, z);
  });
}

/** Long, quiet dunes. */
export function dunes(grid: Grid, seat: Spot): Formation {
  return build(grid, { seat, swell: 0.35, traffic: 16 }, (x, z, pin) => {
    const bend = fbm2(x * 0.03 + 5, z * 0.03 - 2, 3) * 7;
    const crest = Math.sin((x * 0.55 + z * 0.8) * 0.2 + bend);
    const d = Math.hypot(x - seat.x, z - seat.z);
    pin.h = settle(crest * 2.4 * smoothstep(6, 22, d), x, z, 0.2);
  });
}

/** Where project screenshots stand. */
const SCREEN: Rect = [-20, -19, 56, 35];
export const SCREEN_HEIGHT = 4.2;
export const screenRect = (grid: Grid) => snapRect(grid, SCREEN);

/** Small platforms that light up when a signal reaches them. */
export type Plinth = Rect;

/** A project's screen raised out of the board like a slab. */
export function screen(grid: Grid, slot: number, seat: Spot, plinths: Plinth[] = []): Formation {
  const rect = screenRect(grid);
  const stands = plinths.map((p) => snapRect(grid, p));
  return build(grid, { seat, slot, rect, swell: 0.12, traffic: 7 }, (x, z, pin) => {
    if (inRect(rect, x, z)) {
      pin.h = SCREEN_HEIGHT;
      return;
    }
    const d = rectDistance(rect, x, z);
    pin.h = settle((fbm2(x * 0.07 + 31 * slot, z * 0.07 + 4, 3) - 0.5) * 5 * smoothstep(4, 30, d) - 0.4, x, z);
    if (d < 1.3) pin.l = 0.95;
    for (const s of stands) {
      if (inRect(s, x, z)) {
        pin.h = 2.4;
        paint(pin, 0.62, 0.68, 0.98, 0.5);
      } else if (inRect(s, x, z, 1.2)) {
        pin.h = Math.min(pin.h, 0);
        pin.l = Math.max(pin.l, 0.3);
      }
    }
  });
}

/* ---------- behind the button: four terraces, one behind the other ---------- */

export const TERRACE = { x: -31, w: 62, front: 13, deep: 15, rise: 5.5, count: 4 } as const;

/** Relief on each terrace: a page, its routes, its records, its way out. */
function relief(layer: number, x: number, u: number): number {
  // u runs 0 at the front edge to 15 at the back
  if (layer === 0) {
    // a page: header at the back, a hero, three cards
    if (u > 12 && u < 13.6 && x > -28 && x < 28) return 1.1;
    if (u > 4 && u < 10.5 && x > -28 && x < -9) return 1.8;
    if (u > 1.4 && u < 3 && x > -28 && x < -19) return 2.4;
    for (const cx of [-5, 7, 19]) if (x > cx && x < cx + 9 && u > 1.6 && u < 10.5) return u > 5.4 ? 1.6 : 0.8;
    return 0;
  }
  if (layer === 1) {
    // routes: lanes that meet in one hub
    if (Math.abs(x) < 5.5 && Math.abs(u - 7.5) < 5) return 3.4;
    const lane = Math.abs(((u + 0.25) % 3.4) - 1.7) < 0.75;
    return lane ? -0.9 : 0.9;
  }
  if (layer === 2) {
    // records: evenly spaced blocks, no two the same
    const bx = Math.floor((x + 60) / 4);
    const bz = Math.floor(u / 4);
    const inside = (x + 60) % 4 > 0.9 && u % 4 > 0.9;
    return inside ? 0.8 + 4.4 * hash2(bx + 11, bz * 7 + 3) : -0.6;
  }
  // going live: rings running outward
  const d = Math.hypot(x * 0.8, (u - 1) * 1.25);
  return 1.3 + 1.5 * Math.sin(d * 0.72);
}

export function terraces(grid: Grid, seat: Spot, active: number): Formation {
  return build(grid, { seat, swell: 0.05, traffic: 5 }, (x, z, pin) => {
    const { x: x0, w, front, deep, rise, count } = TERRACE;
    const u = front - z;
    const layer = Math.floor(u / deep);
    const across = x > x0 && x < x0 + w;
    if (across && u >= 0 && layer < count) {
      const on = layer === active;
      const depth = u - layer * deep;
      pin.h = settle((layer + 1) * rise - 2 + relief(layer, x, depth) * (on ? 1.15 : 0.85), x, z, 0.12);
      if (on) {
        paint(pin, 0.5, 0.57, 0.96, 0.62);
        pin.l = 0.16 + (depth < 1.2 ? 0.9 : 0);
      }
      return;
    }
    const d = Math.max(x0 - x, x - x0 - w, 0);
    const fall = u < 0 ? 0 : lerp(clamp(layer + 1, 0, count) * rise * 0.45, 0, smoothstep(0, 16, d));
    pin.h = settle(fall * 0.6 + (fbm2(x * 0.08 + 9, z * 0.08, 3) - 0.5) * 4 * smoothstep(6, 26, Math.abs(z - seat.z) + d), x, z);
  });
}

/* ---------- portrait ---------- */

const PORTRAIT: Rect = [-17, -25, 36, 49];
export const portraitRect = (grid: Grid) => snapRect(grid, PORTRAIT);

/** `depth(u, v)` is how far the person stands out of the wall at that point of the photo, 0 to 1. */
export function portrait(grid: Grid, slot: number, seat: Spot, depth: (u: number, v: number) => number): Formation {
  const rect = portraitRect(grid);
  return build(grid, { seat, slot, rect, swell: 0.12, traffic: 6 }, (x, z, pin) => {
    if (inRect(rect, x, z)) {
      pin.h = 2.4 + depth((x - rect[0]) / rect[2], (z - rect[1]) / rect[3]) * 4.6;
      return;
    }
    const d = rectDistance(rect, x, z);
    pin.h = settle((fbm2(x * 0.07 + 8, z * 0.07 + 40, 3) - 0.5) * 5 * smoothstep(4, 30, d) - 0.4, x, z);
    if (d < 1.3) pin.l = 0.7;
  });
}

/* ---------- how I work: four small demonstrations ---------- */

export function method(grid: Grid, seat: Spot, step: number): Formation {
  const calm = (x: number, z: number) => settle((noise2(x * 0.08, z * 0.08) - 0.5) * 1.2, x, z, 0.14);
  if (step === 0) {
    // model first: noise on the left settles into records on the right
    return build(grid, { seat, swell: 0.05, traffic: 5 }, (x, z, pin) => {
      pin.h = calm(x, z);
      if (x < -34 || x > 40 || z < -30 || z > 8) return;
      const order = smoothstep(-16, 6, x);
      const mess = (hash2(Math.floor(x * 3), Math.floor(z * 3)) - 0.35) * 9;
      const bx = Math.floor((x + 80) / 6);
      const bz = Math.floor((z + 60) / 6);
      const inside = (x + 80) % 6 > 1 && (z + 60) % 6 > 1;
      const tidy = inside ? 4 : -0.8;
      pin.h = lerp(mess, tidy, order);
      if (order > 0.6 && inside) {
        paint(pin, 0.55, 0.62, 0.98, 0.55);
        pin.l = hash2(bx, bz + 5) > 0.72 ? 0.35 : 0;
      }
      if (order > 0.6 && !inside) pin.l = 0.4;
    });
  }
  if (step === 1) {
    // thin slices: each one ready before the next, the front ones already lit
    return build(grid, { seat, swell: 0.05, traffic: 4 }, (x, z, pin) => {
      pin.h = calm(x, z);
      const count = 9;
      const s = Math.floor((x + 33) / 8);
      if (s < 0 || s >= count || z < -26 || z > 4) return;
      if ((x + 33) % 8 > 4.1) return;
      const done = s < 6;
      pin.h = done ? 9 : 9 * (1 - (s - 5) * 0.27);
      if (done) {
        paint(pin, 0.55, 0.62, 0.98, 0.55);
        pin.l = z > 2.4 || z < -24.4 ? 0.7 : 0.1;
      }
    });
  }
  if (step === 2) {
    // speed: long clean blades, nothing in the way
    return build(grid, { seat, swell: 0.03, traffic: 6 }, (x, z, pin) => {
      pin.h = calm(x, z) * 0.4;
      const lane = Math.floor((z + 30) / 8);
      if (z < -30 || z >= 10) return;
      const across = ((z + 30) % 8) / 8;
      const start = -40 + 16 * hash2(lane, 3);
      const t = (x - start) / (66 + 14 * hash2(lane, 9));
      if (t < 0 || t > 1) return;
      const blade = smoothstep(0, 0.3, across) * smoothstep(0.86, 0.5, across);
      pin.h = 9 * Math.pow(t, 1.5) * blade;
      if (blade > 0.2) paint(pin, 0.55, 0.62, 0.98, 0.6 * t);
      if (across > 0.86) pin.l = 0.75 * smoothstep(0, 0.8, t);
    });
  }
  // intent: everything holds still so one thing can move
  return build(grid, { seat, swell: 0, traffic: 0 }, (x, z, pin) => {
    pin.h = 0;
    const d = Math.max(Math.abs(x - 4), Math.abs(z + 10));
    if (d < 4.2) {
      pin.h = 13;
      paint(pin, 1, 0.76, 0.56, 0.85);
      pin.l = 0.5;
    } else if (d < 5.4) pin.l = 1.2;
    else pin.l = 0.36 * Math.exp(-(((d - 4) / 9) ** 2));
  });
}

/* ---------- the path so far: a staircase ---------- */

export const STAIR = { x: -45, w: 18, count: 5, low: 1.5, rise: 4.4, near: 11, far: -11 } as const;
export const stairSeat = (i: number): Spot & { y: number } => ({ x: STAIR.x + STAIR.w * (i + 0.5), z: 0, y: STAIR.low + STAIR.rise * i });

export function stairs(grid: Grid, active: number): Formation {
  const seat = stairSeat(active);
  return build(grid, { seat, seatY: seat.y, swell: 0.05, traffic: 8 }, (x, z, pin) => {
    const i = Math.floor((x - STAIR.x) / STAIR.w);
    const on = i >= 0 && i < STAIR.count && z > STAIR.far && z < STAIR.near;
    if (on) {
      pin.h = STAIR.low + STAIR.rise * i + (hash2(Math.floor(x * 5), Math.floor(z * 3)) - 0.5) * 0.12;
      if (i <= active) paint(pin, 0.5, 0.57, 0.96, i === active ? 0.68 : 0.3);
      // light runs down the front and left edges of the step you're on
      const left = x - STAIR.x - i * STAIR.w;
      if (i === active && (STAIR.near - z < 1.3 || left < 1.3)) pin.l = 0.8;
      return;
    }
    const slope = clamp((x - STAIR.x) / (STAIR.w * STAIR.count), 0, 1);
    const d = Math.max(z - STAIR.near, STAIR.far - z, STAIR.x - x, x - STAIR.x - STAIR.w * STAIR.count, 0);
    const skirt = slope * 12 * smoothstep(20, 0, d) * (z < 0 ? 0.8 : 0.22);
    pin.h = settle(skirt + (fbm2(x * 0.07 + 2, z * 0.07 + 12, 3) - 0.5) * 6 * smoothstep(3, 26, d) - 0.4, x, z);
    if (i === active && z >= STAIR.near && z < STAIR.near + 1.3) pin.l = 0.9;
  });
}

/* ---------- contact: seats around a stage ---------- */

export function arena(grid: Grid, seat: Spot): Formation {
  return build(grid, { seat, swell: 0.08, traffic: 22 }, (x, z, pin) => {
    const d = Math.hypot((x - seat.x) * 0.82, z - seat.z);
    const row = Math.floor((d - 13) / 5);
    const behind = smoothstep(14, -16, z - seat.z);
    const h = row >= 0 ? (row + 1) * 1.35 * lerp(0.12, 1, behind) : 0;
    pin.h = settle(Math.min(h, 13), x, z, 0.14);
    if (row >= 0 && row < 7 && (d - 13) % 5 < 1.1) pin.l = 0.42 * behind * (1 - row / 9);
  });
}
