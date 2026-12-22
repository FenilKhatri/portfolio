import { cellAt, cellX, cellZ } from "./grid.ts";
import type { Grid, Rect } from "./grid.ts";
import { hash2 } from "./noise.ts";

/** A shape the board can take. Arrays hold one value per pin. */
export type Formation = {
  height: Float32Array;
  /** light resting under each pin */
  light: Float32Array;
  /** r, g, b, amount per pin; optional */
  tint?: Uint8Array;
  /** which picture the pins show inside `rect` (1 to 4), 0 for none */
  slot: number;
  rect?: Rect;
  /** how much the pins breathe */
  swell: number;
  /** how many idle signals run through the streets */
  traffic: number;
};

type Front = { to: Formation; x: number; z: number; speed: number; age: number; passed: Uint8Array };
type Ripple = { x: number; z: number; age: number; amp: number; speed: number; band: number; reach: number; light: number };

/** A point of light that runs between the pins. */
export type Signal = {
  x: number;
  z: number;
  /** remaining corners to visit; without them the signal wanders */
  path: [number, number][] | null;
  dx: number;
  dz: number;
  speed: number;
  strength: number;
  life: number;
};

const TRAIL = 1.7; // how fast a trail fades, per second
const RELAX = 3.2; // how fast resting light follows a new formation

/**
 * The physics of the board. Every pin is a damped spring that chases the current formation.
 * A formation arrives as a wave front from wherever the big key lands; ripples and signals ride on top.
 * Pure number crunching with no WebGL, so it can be tested on its own.
 */
export class Board {
  readonly grid: Grid;
  /** settled spring state */
  readonly height: Float32Array;
  readonly velocity: Float32Array;
  readonly target: Float32Array;
  /** what is drawn: springs plus ripples, swell and the pointer's dent */
  readonly drawn: Float32Array;
  readonly restLight: Float32Array;
  readonly restTarget: Float32Array;
  readonly trail: Float32Array;
  readonly shown: Uint8Array;
  readonly wanted: Uint8Array;
  readonly show: Float32Array;
  readonly tint: Float32Array;
  readonly tintTarget: Float32Array;
  /** 0 to 1: how much sky a pin sees */
  readonly open: Float32Array;
  readonly haze: Float32Array;
  signals: Signal[] = [];
  /** no idle signals and no swell: for visitors who asked for less motion */
  quiet = false;
  pointer = { x: 0, z: 0, amount: 0, wanted: 0 };
  private tintMoving = true;
  private tintDirty = true;

  private readonly block = { x: 0, z: 0, half: 0, bottom: 100 };
  private fronts: Front[] = [];
  private ripples: Ripple[] = [];
  private current: Formation | null = null;
  private readonly stiff: Float32Array;
  private readonly xs: Float32Array;
  private readonly zs: Float32Array;
  private readonly scratch: Float32Array;
  private swell = 0;
  private clock = 0;
  private seed = 1;

  constructor(grid: Grid) {
    const n = grid.count;
    this.grid = grid;
    this.height = new Float32Array(n);
    this.velocity = new Float32Array(n);
    this.target = new Float32Array(n);
    this.drawn = new Float32Array(n);
    this.restLight = new Float32Array(n);
    this.restTarget = new Float32Array(n);
    this.trail = new Float32Array(n);
    this.shown = new Uint8Array(n);
    this.wanted = new Uint8Array(n);
    this.show = new Float32Array(n);
    this.tint = new Float32Array(n * 4);
    this.tintTarget = new Float32Array(n * 4);
    this.open = new Float32Array(n).fill(1);
    this.haze = new Float32Array(n);
    this.scratch = new Float32Array(n);
    this.stiff = new Float32Array(n);
    this.xs = new Float32Array(n);
    this.zs = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.xs[i] = cellX(grid, i);
      this.zs[i] = cellZ(grid, i);
      this.stiff[i] = 105 + 55 * hash2(i, 7);
    }
  }

  get formation() {
    return this.current;
  }

  /** Sends a new formation out from a point. With `instant`, the board simply is the new shape. */
  form(to: Formation, x: number, z: number, opts: { speed?: number; instant?: boolean } = {}) {
    this.current = to;
    if (opts.instant) {
      this.fronts = [];
      for (let i = 0; i < this.grid.count; i++) {
        this.adopt(to, i);
        this.height[i] = this.target[i];
        this.velocity[i] = 0;
        this.restLight[i] = this.restTarget[i];
        this.shown[i] = this.wanted[i];
        this.show[i] = this.wanted[i] ? 1 : 0;
      }
      this.tint.set(this.tintTarget);
      this.tintMoving = true;
      return;
    }
    // a newer front overtakes older ones; what they haven't reached yet no longer matters
    this.fronts = [{ to, x, z, speed: opts.speed ?? 58, age: 0, passed: new Uint8Array(this.grid.count) }];
  }

  private adopt(to: Formation, i: number) {
    this.target[i] = to.height[i];
    this.restTarget[i] = to.light[i];
    this.wanted[i] = to.slot && to.rect && this.inside(to.rect, i) ? to.slot : 0;
    const t = i * 4;
    if (to.tint) {
      this.tintTarget[t] = to.tint[t] / 255;
      this.tintTarget[t + 1] = to.tint[t + 1] / 255;
      this.tintTarget[t + 2] = to.tint[t + 2] / 255;
      this.tintTarget[t + 3] = to.tint[t + 3] / 255;
    } else {
      this.tintTarget[t + 3] = 0;
    }
  }

  private inside([x, z, w, d]: Rect, i: number) {
    return this.xs[i] > x && this.xs[i] < x + w && this.zs[i] > z && this.zs[i] < z + d;
  }

  /** A ring that runs outward: up, then down, then gone. */
  ripple(x: number, z: number, opts: { amp?: number; speed?: number; band?: number; reach?: number; light?: number } = {}) {
    if (this.ripples.length > 5) this.ripples.shift();
    this.ripples.push({ x, z, age: 0, amp: 2.2, speed: 58, band: 13, reach: 46, light: 0.9, ...opts });
  }

  /** Lets go of a point of light. With a path it follows the corners; without one it wanders. */
  signal(s: Partial<Signal> & { x: number; z: number }) {
    if (this.signals.length > 90) return;
    this.signals.push({ path: null, dx: 1, dz: 0, speed: 34, strength: 1, life: 4, ...s });
  }

  /** The key is solid: pins under it never poke through. */
  press(x: number, z: number, half: number, bottom: number) {
    this.block.x = x;
    this.block.z = z;
    this.block.half = half;
    this.block.bottom = bottom;
  }

  /** Lights up a patch, e.g. a plinth a signal has reached. */
  flare(rect: Rect, amount: number) {
    for (let i = 0; i < this.grid.count; i++) if (this.inside(rect, i)) this.trail[i] = Math.max(this.trail[i], amount);
  }

  private random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private runSignals(dt: number) {
    const { grid, trail, wanted } = this;
    const idle = this.signals.filter((s) => !s.path).length;
    const room = this.quiet ? 0 : (this.current?.traffic ?? 0);
    if (idle < room && this.random() < dt * room * 0.9) {
      const along = this.random() < 0.5;
      const dir = this.random() < 0.5 ? 1 : -1;
      const w = grid.cols * grid.pitch;
      const d = grid.rows * grid.pitch;
      this.signal({
        x: grid.left + this.random() * w,
        z: grid.far + this.random() * d,
        dx: along ? dir : 0,
        dz: along ? 0 : dir,
        speed: 16 + this.random() * 20,
        strength: 0.55 + this.random() * 0.45,
        life: 1.6 + this.random() * 2.6,
      });
    }
    for (const s of this.signals) {
      s.life -= dt;
      let left = s.speed * dt;
      while (left > 0) {
        const stride = Math.min(left, grid.pitch * 0.5);
        left -= stride;
        if (s.path) {
          const next = s.path[0];
          if (!next) {
            s.life = 0;
            break;
          }
          const ax = next[0] - s.x;
          const az = next[1] - s.z;
          const dist = Math.hypot(ax, az);
          if (dist <= stride) {
            s.x = next[0];
            s.z = next[1];
            s.path.shift();
          } else {
            s.x += (ax / dist) * stride;
            s.z += (az / dist) * stride;
          }
        } else {
          s.x += s.dx * stride;
          s.z += s.dz * stride;
          const ahead = cellAt(grid, s.x + s.dx * grid.pitch, s.z + s.dz * grid.pitch);
          // turn at the edge of a picture, and now and then at a crossing
          if ((ahead >= 0 && wanted[ahead]) || this.random() < 0.012) {
            const turn = this.random() < 0.5 ? 1 : -1;
            [s.dx, s.dz] = [s.dz * turn, s.dx * turn];
          }
        }
        const i = cellAt(grid, s.x, s.z);
        if (i >= 0 && !(wanted[i] && !s.path)) trail[i] = Math.max(trail[i], s.strength * Math.min(1, s.life * 2.5));
      }
    }
    this.signals = this.signals.filter((s) => s.life > 0);
  }

  step(dt: number) {
    const { grid, height, velocity, target, drawn, restLight, restTarget, trail, shown, wanted, show, xs, zs, stiff } = this;
    const n = grid.count;
    this.clock += dt;
    this.runSignals(dt);

    // --- fronts hand their formation to the pins they pass
    for (const f of this.fronts) {
      f.age += dt;
      const r = f.age * f.speed;
      const r2 = r * r;
      let remaining = false;
      for (let i = 0; i < n; i++) {
        if (f.passed[i]) continue;
        const dx = xs[i] - f.x;
        const dz = zs[i] - f.z;
        if (dx * dx + dz * dz > r2) {
          remaining = true;
          continue;
        }
        f.passed[i] = 1;
        const from = target[i];
        this.adopt(f.to, i);
        const change = Math.abs(this.target[i] - from);
        // pins duck before they move, so pictures swap out of sight
        if (change > 0.4 || shown[i] !== wanted[i]) velocity[i] -= Math.min(6 + change * 2.2, 26);
        trail[i] = Math.max(trail[i], Math.min(0.1 + change * 0.075, 0.7));
      }
      if (!remaining) f.age = -1;
    }
    if (this.fronts.length) {
      this.tintMoving = true;
      this.fronts = this.fronts.filter((f) => f.age >= 0);
    }

    this.ripples = this.ripples.filter((r) => ((r.age += dt), r.age * r.speed - r.band < r.reach * 3.2));

    const swellTo = this.quiet ? 0 : (this.current?.swell ?? 0);
    this.swell += (swellTo - this.swell) * (1 - Math.exp(-dt * 1.5));
    const b = this.block;
    const p = this.pointer;
    p.amount += (p.wanted - p.amount) * (1 - Math.exp(-dt * 9));
    p.wanted *= Math.exp(-dt * 1.1);

    const fadeTrail = Math.exp(-dt * TRAIL);
    const relax = 1 - Math.exp(-dt * RELAX);
    const outRate = dt * 10;
    const inRate = dt * 4.5;
    const t = this.clock;

    for (let i = 0; i < n; i++) {
      // spring, split in two half steps to stay stable on slow frames
      const k = stiff[i];
      const c = 1.18 * Math.sqrt(k);
      const h2 = dt * 0.5;
      velocity[i] += (k * (target[i] - height[i]) - c * velocity[i]) * h2;
      height[i] += velocity[i] * h2;
      velocity[i] += (k * (target[i] - height[i]) - c * velocity[i]) * h2;
      height[i] += velocity[i] * h2;

      restLight[i] += (restTarget[i] - restLight[i]) * relax;
      trail[i] *= fadeTrail;

      if (shown[i] !== wanted[i]) {
        show[i] -= outRate;
        if (show[i] <= 0) {
          show[i] = 0;
          shown[i] = wanted[i];
        }
      } else if (shown[i] && show[i] < 1) {
        show[i] = Math.min(1, show[i] + inRate);
      }

      let off = 0;
      const x = xs[i];
      const z = zs[i];
      for (const r of this.ripples) {
        const dx = x - r.x;
        const dz = z - r.z;
        const d2 = dx * dx + dz * dz;
        const edge = r.age * r.speed;
        if (d2 > edge * edge) continue;
        const d = Math.sqrt(d2);
        const phase = (edge - d) / r.band;
        if (phase >= 1) continue;
        const fall = Math.exp(-d / r.reach) * (1 - phase);
        const wave = Math.sin(phase * Math.PI * 2);
        off += r.amp * fall * wave * (shown[i] ? 0.45 : 1);
        if (wave > 0) trail[i] = Math.max(trail[i], r.light * fall * wave);
      }
      if (this.swell > 0.001 && !shown[i]) off += this.swell * Math.sin(x * 0.16 + t * 0.9) * Math.sin(z * 0.13 - t * 0.7);
      if (p.amount > 0.004) {
        const dx = x - p.x;
        const dz = z - p.z;
        const g = Math.exp(-(dx * dx + dz * dz) / 9.5);
        if (g > 0.01) {
          off -= p.amount * g * (shown[i] ? 0.9 : 1.5);
          trail[i] = Math.max(trail[i], p.amount * g * 0.85);
        }
      }
      let y = height[i] + off;
      if (y > b.bottom && Math.abs(x - b.x) < b.half && Math.abs(z - b.z) < b.half) {
        y = b.bottom;
        if (height[i] > y) {
          height[i] = y;
          if (velocity[i] > 0) velocity[i] = 0;
        }
      }
      drawn[i] = y;
    }

    if (this.tintMoving) {
      const { tint, tintTarget } = this;
      let moving = this.fronts.length > 0;
      const e = 1 - Math.exp(-dt * 7);
      for (let i = 0; i < tint.length; i++) {
        const d = tintTarget[i] - tint[i];
        if (d > 0.004 || d < -0.004) {
          tint[i] += d * e;
          moving = true;
        } else tint[i] = tintTarget[i];
      }
      this.tintMoving = moving;
      this.tintDirty = true;
    }
    this.blur();
  }

  /** Openness (soft, large-scale shade) and haze (light spilling onto neighbours), from box blurs. */
  private blur() {
    const { grid, drawn, open, haze, trail, restLight, scratch } = this;
    const radius = Math.max(1, Math.round(2.6 / grid.pitch));
    box(drawn, scratch, open, grid.cols, grid.rows, radius);
    for (let i = 0; i < grid.count; i++) {
      const v = 1 - (open[i] - drawn[i]) * 0.34;
      open[i] = v < 0 ? 0 : v > 1 ? 1 : v;
      haze[i] = trail[i] + restLight[i];
    }
    box(haze, scratch, haze, grid.cols, grid.rows, radius);
  }

  /** Packs everything the shader needs: height, light, openness + haze, picture. Returns whether tints changed too. */
  write(state: Float32Array, tint: Uint8Array): boolean {
    const { grid, drawn, trail, restLight, open, haze, shown, show } = this;
    for (let i = 0; i < grid.count; i++) {
      const o = i * 4;
      state[o] = drawn[i];
      state[o + 1] = trail[i] + restLight[i];
      state[o + 2] = Math.floor(open[i] * 255) + Math.min(haze[i] * 0.5, 0.999);
      state[o + 3] = shown[i] + show[i] * 0.999;
    }
    if (!this.tintDirty) return false;
    for (let i = 0; i < tint.length; i++) tint[i] = this.tint[i] * 255;
    this.tintDirty = false;
    return true;
  }
}

/** Box blur, two running sums; `to` may be the same array as `from`. */
function box(from: Float32Array, scratch: Float32Array, to: Float32Array, cols: number, rows: number, r: number) {
  const w = 1 / (2 * r + 1);
  for (let y = 0; y < rows; y++) {
    const o = y * cols;
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += from[o + Math.min(Math.max(k, 0), cols - 1)];
    for (let x = 0; x < cols; x++) {
      scratch[o + x] = sum * w;
      sum += from[o + Math.min(x + r + 1, cols - 1)] - from[o + Math.max(x - r, 0)];
    }
  }
  for (let x = 0; x < cols; x++) {
    let sum = 0;
    for (let k = -r; k <= r; k++) sum += scratch[Math.min(Math.max(k, 0), rows - 1) * cols + x];
    for (let y = 0; y < rows; y++) {
      to[y * cols + x] = sum * w;
      sum += scratch[Math.min(y + r + 1, rows - 1) * cols + x] - scratch[Math.max(y - r, 0) * cols + x];
    }
  }
}
