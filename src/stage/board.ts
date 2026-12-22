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
  /** how many signals wander through the streets while the scene is fresh */
  traffic: number;
};

type Front = { to: Formation; x: number; z: number; speed: number; reached: number };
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
const DARK = 0.012; // light nobody can see any more
const RELAX = 3.2; // how fast resting light follows a new formation

/**
 * The physics of the board. Every pin is a damped spring that chases the current formation.
 * A formation arrives as a wave front from wherever the big key lands; ripples and signals ride on top.
 * Only pins that have something to do are worked on, so a board at rest costs nothing.
 * Pure number crunching with no WebGL, so it can be tested on its own.
 */
export class Board {
  readonly grid: Grid;
  /** what is drawn: springs plus ripples and the pointer's dent */
  readonly drawn: Float32Array;
  /** per pin for the graphics chip: r light (square root of a quarter), g how much a picture shows, b which one */
  readonly info: Uint8Array;
  /** per pin for the graphics chip: r, g, b, amount */
  readonly tint: Uint8Array;
  /** set by step(): whether anything above changed */
  changed = true;
  tintChanged = true;
  readonly trail: Float32Array;
  signals: Signal[] = [];
  /** share of a formation's idle signals to let loose, 0 to 1 */
  traffic = 1;
  pointer = { x: 0, z: 0, amount: 0, wanted: 0 };

  /** settled spring state */
  private readonly height: Float32Array;
  private readonly velocity: Float32Array;
  private readonly target: Float32Array;
  private readonly restLight: Float32Array;
  private readonly restTarget: Float32Array;
  private readonly shown: Uint8Array;
  private readonly wanted: Uint8Array;
  private readonly show: Float32Array;
  private readonly tintNow: Float32Array;
  private readonly tintTarget: Uint8Array;
  private readonly stiff: Float32Array;
  private readonly damp: Float32Array;
  private readonly xs: Float32Array;
  private readonly zs: Float32Array;
  /** offset from ripples and the pointer, gathered anew each step */
  private readonly off: Float32Array;
  /** 1 while a pin has something to do */
  private readonly awake: Uint8Array;
  private busy = 1;
  private readonly block = { x: 0, z: 0, half: 0, bottom: 100 };
  private front: Front | null = null;
  private ripples: Ripple[] = [];
  private current: Formation | null = null;
  private seed = 1;

  constructor(grid: Grid) {
    const n = grid.count;
    this.grid = grid;
    this.drawn = new Float32Array(n);
    this.info = new Uint8Array(n * 4);
    this.tint = new Uint8Array(n * 4);
    this.trail = new Float32Array(n);
    this.height = new Float32Array(n);
    this.velocity = new Float32Array(n);
    this.target = new Float32Array(n);
    this.restLight = new Float32Array(n);
    this.restTarget = new Float32Array(n);
    this.shown = new Uint8Array(n);
    this.wanted = new Uint8Array(n);
    this.show = new Float32Array(n);
    this.tintNow = new Float32Array(n * 4);
    this.tintTarget = new Uint8Array(n * 4);
    this.off = new Float32Array(n);
    this.awake = new Uint8Array(n).fill(1);
    this.stiff = new Float32Array(n);
    this.damp = new Float32Array(n);
    this.xs = new Float32Array(n);
    this.zs = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.xs[i] = cellX(grid, i);
      this.zs[i] = cellZ(grid, i);
      this.stiff[i] = 105 + 55 * hash2(i, 7);
      this.damp[i] = 1.18 * Math.sqrt(this.stiff[i]);
    }
  }

  get formation() {
    return this.current;
  }

  /** Nothing moves, glows down or is on its way: the picture will not change until something new happens. */
  get resting() {
    return this.busy === 0 && !this.front && !this.ripples.length && !this.signals.length && this.pointer.amount < 0.004 && this.pointer.wanted < 0.004;
  }

  /** A wave is on its way across the board. */
  get waving() {
    return this.front !== null || this.ripples.length > 0;
  }

  /** Height of the pin at a place, or very low where there is none. */
  at(x: number, z: number) {
    const i = cellAt(this.grid, x, z);
    return i < 0 ? -9 : this.drawn[i];
  }

  /** Lights the gap around one pin, by its number. */
  touch(i: number, amount: number) {
    this.glow(i, amount);
  }

  /** Lights the gap around the pin at a place. */
  light(x: number, z: number, amount: number) {
    const i = cellAt(this.grid, x, z);
    if (i >= 0) this.glow(i, amount);
  }

  /** Sends a new formation out from a point. With `instant`, the board simply is the new shape. */
  form(to: Formation, x: number, z: number, opts: { speed?: number; instant?: boolean } = {}) {
    this.current = to;
    if (opts.instant) {
      this.front = null;
      for (let i = 0; i < this.grid.count; i++) {
        this.adopt(to, i);
        this.height[i] = this.target[i];
        this.velocity[i] = 0;
        this.restLight[i] = this.restTarget[i];
        this.shown[i] = this.wanted[i];
        this.show[i] = this.wanted[i] ? 1 : 0;
      }
      this.tintNow.set(this.tintTarget);
      this.tint.set(this.tintTarget);
      this.tintChanged = true;
      return;
    }
    // a newer front overtakes an older one; what that hasn't reached yet no longer matters
    this.front = { to, x, z, speed: opts.speed ?? 78, reached: -1 };
  }

  private adopt(to: Formation, i: number) {
    this.awake[i] = 1;
    this.target[i] = to.height[i];
    this.restTarget[i] = to.light[i];
    this.wanted[i] = to.slot && to.rect && this.inside(to.rect, i) ? to.slot : 0;
    const t = i * 4;
    if (to.tint) {
      this.tintTarget[t] = to.tint[t];
      this.tintTarget[t + 1] = to.tint[t + 1];
      this.tintTarget[t + 2] = to.tint[t + 2];
      this.tintTarget[t + 3] = to.tint[t + 3];
    } else {
      this.tintTarget[t + 3] = 0;
    }
  }

  private inside([x, z, w, d]: Rect, i: number) {
    return this.xs[i] > x && this.xs[i] < x + w && this.zs[i] > z && this.zs[i] < z + d;
  }

  /** Visits the pins whose distance from a point is more than `inner` and at most `outer`. */
  private ring(x: number, z: number, inner: number, outer: number, visit: (i: number, distance: number) => void) {
    const { cols, rows, pitch, left, far } = this.grid;
    const first = Math.max(0, Math.ceil((z - outer - far) / pitch - 0.5));
    const last = Math.min(rows - 1, Math.floor((z + outer - far) / pitch - 0.5));
    for (let r = first; r <= last; r++) {
      const dz = far + (r + 0.5) * pitch - z;
      const wide = Math.sqrt(Math.max(0, outer * outer - dz * dz));
      const from = Math.max(0, Math.ceil((x - wide - left) / pitch - 0.5));
      const to = Math.min(cols - 1, Math.floor((x + wide - left) / pitch - 0.5));
      // columns of the hole in the middle
      const hole = inner > 0 && Math.abs(dz) < inner ? Math.sqrt(inner * inner - dz * dz) : -1;
      const skipFrom = hole < 0 ? cols : Math.ceil((x - hole - left) / pitch - 0.5);
      const skipTo = hole < 0 ? -1 : Math.floor((x + hole - left) / pitch - 0.5);
      for (let c = from; c <= to; c++) {
        if (c === Math.max(skipFrom, from) && skipTo >= c) {
          c = skipTo;
          continue;
        }
        const dx = left + (c + 0.5) * pitch - x;
        visit(r * cols + c, Math.sqrt(dx * dx + dz * dz));
      }
    }
  }

  /** A ring that runs outward: up, then down, then gone. */
  ripple(x: number, z: number, opts: { amp?: number; speed?: number; band?: number; reach?: number; light?: number } = {}) {
    if (this.ripples.length > 3) this.ripples.shift();
    this.ripples.push({ x, z, age: 0, amp: 2.2, speed: 72, band: 14, reach: 42, light: 0.9, ...opts });
  }

  /** Lets go of a point of light. With a path it follows the corners; without one it wanders. */
  signal(s: Partial<Signal> & { x: number; z: number }) {
    if (this.signals.length > 60) return;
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
    for (let i = 0; i < this.grid.count; i++) if (this.inside(rect, i)) this.glow(i, amount);
  }

  private glow(i: number, amount: number) {
    if (amount > this.trail[i]) this.trail[i] = amount;
    this.awake[i] = 1;
  }

  private random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private runSignals(dt: number) {
    const { grid, wanted } = this;
    const room = (this.current?.traffic ?? 0) * this.traffic;
    if (room > 0.5) {
      let idle = 0;
      for (const s of this.signals) if (!s.path) idle++;
      if (idle < room && this.random() < dt * room * 0.9) {
        const along = this.random() < 0.5;
        const dir = this.random() < 0.5 ? 1 : -1;
        this.signal({
          x: grid.left + this.random() * grid.cols * grid.pitch,
          z: grid.far + this.random() * grid.rows * grid.pitch,
          dx: along ? dir : 0,
          dz: along ? 0 : dir,
          speed: 16 + this.random() * 20,
          strength: 0.55 + this.random() * 0.45,
          life: 1.4 + this.random() * 1.8,
        });
      }
    }
    if (!this.signals.length) return;
    for (const s of this.signals) {
      // called in: wanderers go out where they are, those on an errand finish it
      if (!this.traffic && !s.path) s.life = Math.min(s.life, 0.4);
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
        if (i >= 0 && !(wanted[i] && !s.path)) this.glow(i, s.strength * Math.min(1, s.life * 2.5));
      }
    }
    this.signals = this.signals.filter((s) => s.life > 0);
  }

  /** The formation reaches the pins its front has passed since the last step. */
  private runFront(dt: number) {
    const f = this.front;
    if (!f) return;
    const { target, shown, wanted, velocity, grid } = this;
    const to = Math.max(f.reached, 0) + f.speed * dt;
    this.ring(f.x, f.z, f.reached, to, (i) => {
      const from = target[i];
      this.adopt(f.to, i);
      const change = Math.abs(target[i] - from);
      // pins duck before they move, so pictures swap out of sight
      if (change > 0.4 || shown[i] !== wanted[i]) velocity[i] -= Math.min(6 + change * 2.2, 26);
      this.glow(i, Math.min(0.1 + change * 0.075, 0.7));
    });
    f.reached = to;
    const farthest = Math.hypot(Math.abs(f.x) - grid.left, Math.abs(f.z) - grid.far);
    if (to <= farthest) return;
    this.front = null;
    // a pin exactly on the edge between two steps can be missed by a rounding error
    for (let i = 0; i < grid.count; i++) if (target[i] !== f.to.height[i]) this.adopt(f.to, i);
  }

  private runRipples(dt: number) {
    if (!this.ripples.length) return;
    const { off, shown } = this;
    for (const r of this.ripples) {
      r.age += dt;
      const edge = r.age * r.speed;
      this.ring(r.x, r.z, edge - r.band, edge, (i, d) => {
        const phase = (edge - d) / r.band;
        const fall = Math.exp(-d / r.reach) * (1 - phase);
        const wave = Math.sin(phase * Math.PI * 2);
        off[i] += r.amp * fall * wave * (shown[i] ? 0.45 : 1);
        this.glow(i, wave > 0 ? r.light * fall * wave : 0);
      });
    }
    this.ripples = this.ripples.filter((r) => r.age * r.speed - r.band < r.reach * 2.4);
  }

  private runPointer(dt: number) {
    const p = this.pointer;
    if (p.amount < 0.004 && p.wanted < 0.004) return;
    p.amount += (p.wanted - p.amount) * (1 - Math.exp(-dt * 9));
    p.wanted *= Math.exp(-dt * 1.6);
    if (p.amount < 0.004) return;
    const { off, shown } = this;
    this.ring(p.x, p.z, -1, 6.4, (i, d) => {
      const g = Math.exp(-(d * d) / 9.5);
      off[i] -= p.amount * g * (shown[i] ? 0.9 : 1.5);
      this.glow(i, p.amount * g * 0.85);
    });
  }

  /** Pins the key is standing on. */
  private runBlock() {
    const b = this.block;
    const { grid, height, awake } = this;
    const c0 = Math.max(0, Math.ceil((b.x - b.half - grid.left) / grid.pitch - 0.5));
    const c1 = Math.min(grid.cols - 1, Math.floor((b.x + b.half - grid.left) / grid.pitch - 0.5));
    const r0 = Math.max(0, Math.ceil((b.z - b.half - grid.far) / grid.pitch - 0.5));
    const r1 = Math.min(grid.rows - 1, Math.floor((b.z + b.half - grid.far) / grid.pitch - 0.5));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * grid.cols + c;
        if (height[i] > b.bottom - 0.01) awake[i] = 1;
      }
    }
  }

  step(dt: number) {
    const { height, velocity, target, drawn, info, restLight, restTarget, trail, shown, wanted, show, xs, zs, stiff, damp, off, awake, tint, tintNow, tintTarget } = this;
    this.runSignals(dt);
    this.runFront(dt);
    this.runRipples(dt);
    this.runPointer(dt);
    this.runBlock();

    const b = this.block;
    const fadeTrail = Math.exp(-dt * TRAIL);
    const relax = 1 - Math.exp(-dt * RELAX);
    const recolour = 1 - Math.exp(-dt * 7);
    const outRate = dt * 10;
    const inRate = dt * 4.5;
    let busy = 0;
    let worked = false;
    let tinted = false;

    for (let i = 0, n = this.grid.count; i < n; i++) {
      if (!awake[i]) continue;
      worked = true;
      let done = true;

      const gap = target[i] - height[i];
      let v = velocity[i];
      if (gap < 0.003 && gap > -0.003 && v < 0.03 && v > -0.03) {
        height[i] = target[i];
        velocity[i] = 0;
      } else {
        v += (stiff[i] * gap - damp[i] * v) * dt;
        velocity[i] = v;
        height[i] += v * dt;
        done = false;
      }

      const rest = restTarget[i] - restLight[i];
      if (rest > 0.004 || rest < -0.004) {
        restLight[i] += rest * relax;
        done = false;
      } else restLight[i] = restTarget[i];
      let light = trail[i];
      if (light > 0) {
        light = light < DARK ? 0 : light * fadeTrail;
        trail[i] = light;
        if (light > 0) done = false;
      }

      if (shown[i] !== wanted[i]) {
        show[i] -= outRate;
        if (show[i] <= 0) {
          show[i] = 0;
          shown[i] = wanted[i];
        }
        done = false;
      } else if (shown[i] && show[i] < 1) {
        show[i] = Math.min(1, show[i] + inRate);
        done = false;
      }

      let y = height[i] + off[i];
      if (off[i] !== 0) {
        off[i] = 0;
        done = false;
      }
      if (y > b.bottom && xs[i] > b.x - b.half && xs[i] < b.x + b.half && zs[i] > b.z - b.half && zs[i] < b.z + b.half) {
        y = b.bottom;
        if (height[i] > y) {
          height[i] = y;
          if (velocity[i] > 0) velocity[i] = 0;
        }
      }
      drawn[i] = y;

      const o = i * 4;
      const l = Math.sqrt((light + restLight[i]) * 0.25);
      info[o] = l < 1 ? l * 255 + 0.5 : 255;
      info[o + 1] = show[i] * 255 + 0.5;
      info[o + 2] = shown[i];

      for (let k = o; k < o + 4; k++) {
        const d = tintTarget[k] - tintNow[k];
        if (d === 0) continue;
        if (d < 1 && d > -1) tintNow[k] = tintTarget[k];
        else {
          tintNow[k] += d * recolour;
          done = false;
        }
        tint[k] = tintNow[k] + 0.5;
        tinted = true;
      }

      if (done) awake[i] = 0;
      else busy++;
    }
    this.busy = busy;
    if (worked) this.changed = true;
    if (tinted) this.tintChanged = true;
  }
}
