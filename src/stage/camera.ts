import { clamp, lerp } from "./noise.ts";

/** A box on screen as shares of the viewport, measured from the top left. */
export type Box = { x: number; y: number; w: number; h: number };
export type Point = readonly [number, number, number];

/** A camera that orbits a target, plus a lens shift (ox, oy in clip space) that places it off centre. */
export type Pose = {
  tx: number;
  ty: number;
  tz: number;
  dist: number;
  /** radians round the target, 0 = in front */
  az: number;
  /** radians above the board */
  el: number;
  /** vertical field of view, radians */
  fov: number;
  ox: number;
  oy: number;
};

export const rad = (deg: number) => (deg * Math.PI) / 180;

export function eyeOf(p: Pose): [number, number, number] {
  const flat = Math.cos(p.el) * p.dist;
  return [p.tx + Math.sin(p.az) * flat, p.ty + Math.sin(p.el) * p.dist, p.tz + Math.cos(p.az) * flat];
}

/** Clip-space position of a world point under a pose. */
export function project(p: Pose, aspect: number, [x, y, z]: Point): { x: number; y: number; depth: number } {
  const [ex, ey, ez] = eyeOf(p);
  const sa = Math.sin(p.az);
  const ca = Math.cos(p.az);
  const se = Math.sin(p.el);
  const ce = Math.cos(p.el);
  const dx = x - ex;
  const dy = y - ey;
  const dz = z - ez;
  const right = dx * ca - dz * sa;
  const up = -dx * sa * se + dy * ce - dz * ca * se;
  const depth = -(dx * sa * ce + dy * se + dz * ca * ce);
  const t = Math.tan(p.fov / 2);
  return { x: right / (depth * t * aspect) + p.ox, y: up / (depth * t) + p.oy, depth };
}

/** Where the horizon falls in clip space. */
export const horizonOf = (p: Pose) => Math.tan(p.el) / Math.tan(p.fov / 2) + p.oy;

const toClip = (b: Box) => ({ cx: (b.x + b.w / 2) * 2 - 1, cy: 1 - (b.y + b.h / 2) * 2, w: b.w * 2, h: b.h * 2 });

/** Moves the camera back until every point fits the box, then shifts the lens so they sit in its middle. */
export function fitPose(points: Point[], view: { az: number; el: number; fov: number }, box: Box, aspect: number): Pose {
  const mid = [0, 1, 2].map((k) => {
    const v = points.map((p) => p[k]);
    return (Math.min(...v) + Math.max(...v)) / 2;
  });
  const pose: Pose = { tx: mid[0], ty: mid[1], tz: mid[2], dist: 120, ...view, ox: 0, oy: 0 };
  const b = toClip(box);
  let bounds = { x0: 0, x1: 0, y0: 0, y1: 0 };
  for (let i = 0; i < 14; i++) {
    const at = points.map((p) => project(pose, aspect, p));
    bounds = {
      x0: Math.min(...at.map((p) => p.x)),
      x1: Math.max(...at.map((p) => p.x)),
      y0: Math.min(...at.map((p) => p.y)),
      y1: Math.max(...at.map((p) => p.y)),
    };
    const over = Math.max((bounds.x1 - bounds.x0) / b.w, (bounds.y1 - bounds.y0) / b.h);
    pose.dist = clamp(pose.dist * over, 24, 420);
    if (Math.abs(over - 1) < 0.002) break;
  }
  pose.ox = b.cx - (bounds.x0 + bounds.x1) / 2;
  pose.oy = b.cy - (bounds.y0 + bounds.y1) / 2;
  return pose;
}

/** Looks across the board at one object, with the horizon held at a given height on screen (share from the top). */
export function horizonPose(target: Point, size: { w: number; h: number }, box: Box, horizon: number, fov: number, aspect: number, az = 0): Pose {
  const b = toClip(box);
  const t = Math.tan(fov / 2);
  const dist = Math.max(size.h / (b.h * t), size.w / (b.w * t * aspect));
  const el = Math.atan(Math.max(1 - horizon * 2 - b.cy, 0.05) * t);
  return { tx: target[0], ty: target[1], tz: target[2], dist, az, el, fov, ox: b.cx, oy: b.cy };
}

/**
 * Lowers the horizon until nothing in view rises above it by more than it may, so hills stay under
 * the headline in every window. `skyline` says how high the scene reaches in clip space.
 */
export function under(line: number, make: (horizon: number) => Pose, skyline: (p: Pose) => number): Pose {
  const limit = 1 - line * 2;
  let horizon = line;
  let pose = make(horizon);
  for (let i = 0; i < 6; i++) {
    const over = skyline(pose) - limit;
    if (over < 0.004) break;
    horizon = Math.min(horizon + over / 2, 0.9);
    pose = make(horizon);
  }
  return pose;
}

/** Close enough that nobody could tell the pictures apart. */
export const samePose = (a: Pose, b: Pose) =>
  Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty) + Math.abs(a.tz - b.tz) + Math.abs(a.dist - b.dist) < 0.02 && Math.abs(a.az - b.az) + Math.abs(a.el - b.el) + Math.abs(a.fov - b.fov) + Math.abs(a.ox - b.ox) + Math.abs(a.oy - b.oy) < 0.0006;

export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    tx: lerp(a.tx, b.tx, t),
    ty: lerp(a.ty, b.ty, t),
    tz: lerp(a.tz, b.tz, t),
    dist: Math.exp(lerp(Math.log(a.dist), Math.log(b.dist), t)),
    az: lerp(a.az, b.az, t),
    el: lerp(a.el, b.el, t),
    fov: lerp(a.fov, b.fov, t),
    ox: lerp(a.ox, b.ox, t),
    oy: lerp(a.oy, b.oy, t),
  };
}
