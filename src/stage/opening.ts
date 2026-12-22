import type { Board, Formation } from "./board.ts";
import { mixPose, rad } from "./camera.ts";
import type { Pose } from "./camera.ts";
import { cellX, cellZ } from "./grid.ts";
import type { Grid } from "./grid.ts";
import { clamp, hash2, lerp, smoothstep } from "./noise.ts";

/*
 * The opening: a film leader counting down from three, made of the keys themselves. Then the board
 * opens into a shaft, the camera falls through it into the light, and comes out of the lamp in the
 * big key on the first screen.
 */

/** Seconds from the start. */
const COUNT = 0.5;
const BEAT = 0.68;
const DIVE = COUNT + BEAT * 3;
const CUT = DIVE + 0.86;
const LAND = CUT + 0.5;
const REVEAL = CUT + 0.42;
const END = CUT + 1.5;

/** Radius of the leader's outer circle, in world units. */
const RING = 25;
/** Half the width of the shaft, and how high its walls rise. */
const SHAFT = 6.4;
const WALL = 30;

export type Shot = {
  pose: Pose;
  /** how close to the eye things may come */
  near: number;
  /** strength of the light that swallows the picture, of the rush toward the middle, and of the film grain */
  veil: number;
  rush: number;
  grain: number;
  /** how dark the world is around it, 0 to 1 */
  dark: number;
};

export type Cue = "cut" | "reveal" | "land" | "end";

export class Opening {
  t = 0;
  private readonly grid: Grid;
  private readonly board: Board;
  private readonly hero: () => Pose;
  private readonly key: { x: number; y: number; z: number };
  private readonly aspect: number;
  /** direction of every pin seen from the middle, clockwise from the top, 0 to 1; -1 where the hand doesn't reach */
  private readonly turn: Float32Array;
  private readonly digits: Formation[];
  private readonly shaft: Formation;
  private shown = 0;
  private given = new Set<Cue>();

  constructor(grid: Grid, board: Board, font: string, aspect: number, hero: () => Pose, key: { x: number; y: number; z: number }) {
    this.grid = grid;
    this.board = board;
    this.aspect = aspect;
    this.hero = hero;
    this.key = key;
    this.turn = new Float32Array(grid.count);
    for (let i = 0; i < grid.count; i++) {
      const [x, z] = [cellX(grid, i), cellZ(grid, i)];
      this.turn[i] = Math.hypot(x, z) > RING * 1.9 ? -1 : (Math.atan2(x, -z) / (Math.PI * 2) + 1) % 1;
    }
    this.digits = ["3", "2", "1"].map((d) => leader(grid, d, font));
    this.shaft = shaft(grid);
    board.form(blank(grid), 0, 0, { instant: true });
    board.light(0, 0, 2.6);
  }

  /** The countdown is over and the first screen's scene is there. */
  get cut() {
    return this.given.has("cut");
  }

  /** Goes straight to the first screen. */
  skip() {
    if (this.t < CUT - 0.2) this.t = CUT - 0.2;
  }

  /** Moves on and returns what the camera sees, and which moments have just come. */
  update(dt: number): { shot: Shot; cues: Cue[] } {
    const before = this.t;
    this.t += dt;
    const { t, board } = this;
    const cues: Cue[] = [];
    for (const [cue, at] of [["cut", CUT], ["reveal", REVEAL], ["land", LAND], ["end", END]] as const) {
      if (t >= at && !this.given.has(cue)) {
        this.given.add(cue);
        cues.push(cue);
      }
    }
    if (t < CUT) {
      if (t < 0.25) board.light(0, 0, 2.6);
      while (this.shown < 3 && t >= COUNT - 0.34 + this.shown * BEAT) {
        board.form(this.digits[this.shown], 0, 0, { speed: 120 });
        board.ripple(0, 0, { amp: 1.5, speed: 105, band: 13, reach: 46, light: 0.8 });
        this.shown++;
      }
      if (this.shown === 3 && t >= DIVE - 0.1) {
        this.shown = 4;
        board.form(this.shaft, 0, 0, { speed: 118 });
        board.ripple(0, 0, { amp: 2.4, speed: 118, band: 20, reach: 70, light: 1.4 });
      }
      this.sweep(before, t);
      return { shot: this.count(t), cues };
    }
    return { shot: this.arrival(t), cues };
  }

  /** The hand of the leader: one round per beat, and the pins it passes light up. */
  private sweep(from: number, to: number) {
    const a = (from - COUNT) / BEAT;
    const b = (to - COUNT) / BEAT;
    if (b <= 0 || a >= 3) return;
    const start = Math.max(a, 0) % 1;
    const width = Math.min(b, 3) - Math.max(a, 0);
    const { turn, board } = this;
    for (let i = 0; i < turn.length; i++) {
      if (turn[i] < 0) continue;
      const behind = (turn[i] - start + 1) % 1;
      if (behind <= width) board.touch(i, 0.62);
    }
  }

  /** Looking straight down on the countdown, and then falling into it. */
  private count(t: number): Shot {
    const half = RING * 1.17;
    const view = Math.tan(rad(15));
    const whole = Math.max(half / view, half / view / this.aspect);
    const out = smoothstep(0, 0.62, t);
    const beat = clamp((t - COUNT + 0.3) / BEAT, 0, 3);
    // every number lands with a knock that eases off
    const knock = beat > 0 && beat < 3 ? Math.exp(-(beat % 1) * 6) * 0.045 : 0;
    const p = clamp((t - DIVE) / (CUT - DIVE), 0, 1);
    const fall = p * p * p * (p * 0.35 + 0.65);
    const height = lerp(lerp(24, whole * (1 - 0.05 * clamp(beat / 3, 0, 1)), out) * (1 - knock), 1.2, fall);
    return {
      pose: {
        tx: 0,
        ty: -3.4 * fall,
        tz: 0,
        dist: height,
        az: rad(lerp(-16, -2, clamp(t / DIVE, 0, 1)) + 95 * p * p * p),
        el: rad(lerp(80, 89.6, smoothstep(0, 0.5, p + out * 0.2))),
        fov: rad(lerp(30, 68, p * p)),
        ox: 0,
        oy: 0,
      },
      near: p > 0 ? 0.3 : 4,
      veil: smoothstep(0.8, 0.99, p),
      rush: 0.32 * smoothstep(0.15, 0.7, p),
      grain: 1,
      dark: 1 - 0.4 * p,
    };
  }

  /** Out of the light in the big key, back to where the whole first screen is in view. */
  private arrival(t: number): Shot {
    const p = clamp((t - CUT) / (END - CUT), 0, 1);
    const ease = 1 - (1 - p) ** 4;
    const hero = this.hero();
    const { x, y, z } = this.key;
    const inside: Pose = { tx: x, ty: y + 0.4, tz: z, dist: 5.2, az: hero.az - rad(40), el: rad(46), fov: rad(62), ox: 0, oy: 0 };
    return {
      pose: mixPose(inside, hero, ease),
      near: lerp(0.3, 4, ease),
      veil: 1 - smoothstep(0, 0.16, p),
      rush: 0.3 * (1 - smoothstep(0, 0.4, p)),
      grain: 1 - smoothstep(0.1, 0.7, p),
      dark: 0.6 * (1 - smoothstep(0, 0.35, p)),
    };
  }
}

const empty = (grid: Grid): Formation => ({ height: new Float32Array(grid.count), light: new Float32Array(grid.count), slot: 0, traffic: 0 });

/** A dark board at rest. */
function blank(grid: Grid): Formation {
  const f = empty(grid);
  for (let i = 0; i < grid.count; i++) f.height[i] = (hash2(i, 5) - 0.5) * 0.3;
  return f;
}

/** Which pins a character covers, `tall` world units high, around the middle. */
function stamp(grid: Grid, text: string, font: string, tall: number): Float32Array {
  const canvas = document.createElement("canvas");
  canvas.width = grid.cols;
  canvas.height = grid.rows;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  const px = tall / grid.pitch / 0.7;
  g.font = `760 ${px}px ${font}`;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.fillStyle = "#fff";
  const m = g.measureText(text);
  g.fillText(text, grid.cols / 2 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, grid.rows / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const data = g.getImageData(0, 0, grid.cols, grid.rows).data;
  return Float32Array.from({ length: grid.count }, (_, i) => data[i * 4 + 3] / 255);
}

/** One frame of a film leader: a number between two circles, on a cross that spans the board. */
function leader(grid: Grid, digit: string, font: string): Formation {
  const f = empty(grid);
  const tint = new Uint8Array(grid.count * 4);
  const on = stamp(grid, digit, font, 25);
  const line = grid.pitch * 0.55;
  for (let i = 0; i < grid.count; i++) {
    const [x, z] = [cellX(grid, i), cellZ(grid, i)];
    const d = Math.hypot(x, z);
    f.height[i] = (hash2(i, 5) - 0.5) * 0.3;
    if (on[i] > 0.45) {
      f.height[i] = 6.5;
      f.light[i] = 0.35;
      tint.set([255, 190, 146, 235], i * 4);
      continue;
    }
    const c = i % grid.cols;
    const edge = [i - 1, i + 1, i - grid.cols, i + grid.cols].some((k) => k >= 0 && k < grid.count && Math.abs((k % grid.cols) - c) < 2 && on[k] > 0.45);
    if (edge) f.light[i] = 1.5;
    else if (Math.abs(d - RING) < line * 1.3 || Math.abs(d - RING * 0.9) < line) {
      f.height[i] = 0.9;
      f.light[i] = 1;
    } else if ((Math.abs(x) < line || Math.abs(z) < line) && d > RING * 0.9) {
      f.height[i] = -0.6;
      f.light[i] = 0.7;
    }
  }
  return { ...f, tint };
}

/** The board opens in the middle and rises all around: a shaft with light at its foot. */
function shaft(grid: Grid): Formation {
  const f = empty(grid);
  for (let i = 0; i < grid.count; i++) {
    const [x, z] = [cellX(grid, i), cellZ(grid, i)];
    const d = Math.max(Math.abs(x), Math.abs(z));
    if (d < SHAFT) {
      f.height[i] = -3.4;
      f.light[i] = 3.2;
    } else {
      const ring = Math.floor((d - SHAFT) / 3);
      f.height[i] = WALL * (1 - 0.5 * hash2(Math.floor(x / 3), Math.floor(z / 3)) * Math.min(1, ring * 0.34)) * smoothstep(60, 20, d);
      f.light[i] = d < SHAFT + 1.2 * grid.pitch ? 1.6 : 0.25;
    }
  }
  return f;
}
