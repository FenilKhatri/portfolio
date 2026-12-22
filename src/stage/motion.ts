import { Quaternion, Vector3 } from "three";
import { clamp, lerp } from "./noise.ts";

/** Where the key can rest: a spot on the board, the height it floats at, and how it leans toward the viewer. */
export type Seat = {
  x: number;
  z: number;
  /** board height around the seat */
  floor: number;
  /** centre height above the floor while it floats */
  hover: number;
  tilt: readonly [number, number, number];
};

/** Half the key's width in world units, and its height. */
export const KEY_SIZE = 4.3;
const KEY_TALL = KEY_SIZE * 0.74;
/** Centre height above the floor when it is pushed all the way in, flush with the board. */
const SUNK = -2.7 + KEY_TALL / 2;

export type KeyEvent = "strike" | "flip" | "leave";

const UP = new Vector3(0, 1, 0);
const flat = new Quaternion();

/**
 * How the key moves. It floats over its seat, sinks when pressed, and hops to the next seat:
 * a crouch, a full somersault, a landing that pushes it into the board, then a springy rise.
 */
export class KeyMotion {
  readonly position = new Vector3();
  readonly rotation = new Quaternion();
  readonly scale = new Vector3(1, 1, 1);
  seat: Seat;
  /** 0 floating, 1 pressed in */
  depth = 1;
  /** where the pointer is relative to the key, -1 to 1 */
  readonly attention = { x: 0, y: 0 };
  still = false;
  /** how much it bobs while it floats: 1 while there is something going on, 0 at rest */
  life = 1;

  private depthSpeed = 0;
  private held = false;
  private struck = true;
  private squash = 0;
  private squashSpeed = 0;
  private clock = 0;
  private readonly lean = { x: 0, y: 0 };
  private flight: { t: number; time: number; from: Vector3; spin: Quaternion; axis: Vector3; arc: number; flipped: boolean } | null = null;
  private readonly tilt = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly part = new Quaternion();

  constructor(seat: Seat) {
    this.seat = seat;
    this.place();
  }

  get flying() {
    return this.flight !== null;
  }

  /** It will look the same from now on, until somebody does something. */
  get resting() {
    const near = (v: number, limit: number) => v < limit && v > -limit;
    return (
      !this.flight &&
      this.life === 0 &&
      near((this.held ? 1 : 0) - this.depth, 0.002) &&
      near(this.depthSpeed, 0.02) &&
      near(this.squash, 0.001) &&
      near(this.squashSpeed, 0.02) &&
      near(this.attention.x - this.lean.x, 0.004) &&
      near(this.attention.y - this.lean.y, 0.004)
    );
  }

  goTo(seat: Seat, instant = false) {
    if (instant) {
      this.seat = seat;
      this.flight = null;
      this.depth = 0;
      this.depthSpeed = 0;
      this.place();
      return;
    }
    const from = this.position.clone();
    const travel = new Vector3(seat.x - from.x, 0, seat.z - from.z);
    const reach = travel.length();
    // somersault over the leading edge; on the spot, over the front
    const axis = reach > 0.5 ? new Vector3().crossVectors(UP, travel.normalize()) : new Vector3(1, 0, 0);
    this.seat = seat;
    this.held = this.letGo = false;
    this.flight = { t: 0, time: 0.5 + Math.min(reach, 95) * 0.0032, from, spin: this.rotation.clone(), axis, arc: 9 + reach * 0.2, flipped: false };
  }

  /** Falls in from above: how the page opens. */
  drop(height: number) {
    this.position.set(this.seat.x, this.seat.floor + height, this.seat.z);
    this.rotation.identity();
    this.flight = { t: 0, time: 0.6, from: this.position.clone(), spin: new Quaternion(), axis: new Vector3(1, 0, 0), arc: 0, flipped: false };
  }

  /** Pushes the key in or lets it go. However short the press, the key always goes all the way down once. */
  press(down: boolean) {
    if (this.flight) return;
    if (down) {
      this.held = true;
      this.struck = false;
      this.letGo = false;
    } else if (this.held) this.letGo = true;
  }

  /** A full press and release, for keyboards and screen readers. */
  tap() {
    this.press(true);
    this.press(false);
  }
  private letGo = false;

  update(dt: number, emit: (e: KeyEvent) => void) {
    this.clock += dt;
    if (this.letGo && this.struck) this.held = this.letGo = false;

    const f = this.flight;
    if (f) {
      if (f.t === 0) emit("leave");
      f.t = Math.min(1, f.t + dt / f.time);
      const t = f.t;
      const go = t * t * (3 - 2 * t);
      const fall = f.arc === 0;
      const endY = this.seat.floor + SUNK;
      const y = fall ? lerp(f.from.y, endY, t * t) : lerp(f.from.y, endY, go) + f.arc * 4 * t * (1 - t) - 1.6 * Math.sin(Math.min(t / 0.16, 1) * Math.PI);
      const vy = (y - this.position.y) / Math.max(dt, 1e-3);
      this.position.set(lerp(f.from.x, this.seat.x, go), y, lerp(f.from.z, this.seat.z, go));
      const spin = clamp((t - 0.06) / 0.86, 0, 1);
      this.rotation.copy(f.spin).slerp(flat, Math.min(1, t * 1.6));
      if (!fall) this.rotation.premultiply(this.turn.setFromAxisAngle(f.axis, spin * spin * (3 - 2 * spin) * Math.PI * 2));
      if (!f.flipped && t > 0.47) {
        f.flipped = true;
        emit("flip");
      }
      const s = 1 + clamp(Math.abs(vy) * 0.0022, 0, 0.14);
      this.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      if (t >= 1) {
        this.flight = null;
        this.depth = 1;
        this.depthSpeed = 0;
        this.squashSpeed = -5.2;
        this.squash = -0.05;
        this.struck = true;
        emit("strike");
      }
      return;
    }

    // press and release: stiff on the way in, loose on the way out
    const goal = this.held ? 1 : 0;
    const k = this.held ? 620 : 150;
    const c = this.held ? 42 : 13.5;
    this.depthSpeed += (k * (goal - this.depth) - c * this.depthSpeed) * dt;
    this.depth += this.depthSpeed * dt;
    if (this.depth > 1) {
      this.depth = 1;
      this.depthSpeed = 0;
    }
    if (this.held && !this.struck && this.depth > 0.9) {
      this.struck = true;
      this.squashSpeed = -3.4;
      emit("strike");
    }
    this.squashSpeed += (-300 * this.squash - 15 * this.squashSpeed) * dt;
    this.squash += this.squashSpeed * dt;
    const e = 1 - Math.exp(-dt * 7);
    this.lean.x += (this.attention.x - this.lean.x) * e;
    this.lean.y += (this.attention.y - this.lean.y) * e;
    this.place();
  }

  private place() {
    const { seat } = this;
    const float = 1 - this.depth;
    const idle = this.still ? 0 : clamp(float, 0, 1) * this.life;
    const bob = idle * 0.42 * Math.sin(this.clock * 1.45);
    this.position.set(seat.x, seat.floor + lerp(SUNK, seat.hover, float) + bob, seat.z);
    const sway = idle * 0.03;
    this.rotation.identity();
    this.tilt.setFromAxisAngle(AXIS_X, (seat.tilt[0] + this.lean.y * 0.16 + sway * Math.sin(this.clock * 1.1)) * float);
    this.rotation.multiply(this.tilt);
    this.part.setFromAxisAngle(UP, (seat.tilt[1] + sway * Math.sin(this.clock * 0.8 + 1)) * float);
    this.rotation.multiply(this.part);
    this.part.setFromAxisAngle(AXIS_Z, (seat.tilt[2] - this.lean.x * 0.16 + sway * Math.cos(this.clock * 1.2)) * float);
    this.rotation.multiply(this.part);
    const s = 1 + this.squash;
    this.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
  }
}

const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Z = new Vector3(0, 0, 1);
