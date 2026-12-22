import assert from "node:assert/strict";
import { test } from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { eyeOf, fitPose, horizonOf, horizonPose, mixPose, project, rad, under } from "./camera.ts";
import type { Box, Point, Pose } from "./camera.ts";

const windows = { phone: 390 / 664, tablet: 820 / 1180, sideways: 844 / 390, laptop: 1440 / 900, ultrawide: 2560 / 1080 };
const slab: Point[] = [
  [-20, 4, -19],
  [36, 4, -19],
  [-20, 4, 16],
  [36, 4, 16],
  [-13, 8, 28],
];

test("project() agrees with three's own camera, lens shift included", () => {
  const pose: Pose = { tx: 3, ty: 1, tz: -4, dist: 90, az: rad(-24), el: rad(38), fov: rad(32), ox: 0.3, oy: -0.2 };
  const aspect = 1.6;
  const cam = new PerspectiveCamera(32, aspect, 1, 500);
  cam.position.set(...eyeOf(pose));
  cam.lookAt(pose.tx, pose.ty, pose.tz);
  cam.updateMatrixWorld();
  cam.projectionMatrix.elements[8] -= pose.ox;
  cam.projectionMatrix.elements[9] -= pose.oy;
  for (const p of slab) {
    const ours = project(pose, aspect, p);
    const theirs = new Vector3(...p).project(cam);
    assert.ok(Math.abs(ours.x - theirs.x) < 1e-4 && Math.abs(ours.y - theirs.y) < 1e-4);
  }
});

for (const [name, aspect] of Object.entries(windows)) {
  test(`${name}: everything that matters lands inside its frame`, () => {
    const box: Box = aspect < 1 ? { x: 0.04, y: 0.09, w: 0.92, h: 0.4 } : { x: 0.37, y: 0.09, w: 0.6, h: 0.87 };
    const pose = fitPose(slab, { az: rad(-15), el: rad(50), fov: rad(30) }, box, aspect);
    for (const p of slab) {
      const at = project(pose, aspect, p);
      const x = (at.x + 1) / 2;
      const y = (1 - at.y) / 2;
      assert.ok(x > box.x - 0.005 && x < box.x + box.w + 0.005, `x ${x}`);
      assert.ok(y > box.y - 0.005 && y < box.y + box.h + 0.005, `y ${y}`);
    }
  });

  test(`${name}: the horizon sits where the page wants it, with the key in its place`, () => {
    const box: Box = { x: 0.55, y: 0.57, w: 0.24, h: 0.33 };
    const pose = horizonPose([10, 6, 17], { w: 10.6, h: 8.8 }, box, 0.42, rad(36), aspect);
    assert.ok(Math.abs((1 - horizonOf(pose)) / 2 - 0.42) < 1e-3);
    const key = project(pose, aspect, [10, 6, 17]);
    assert.ok(Math.abs((key.x + 1) / 2 - 0.67) < 1e-3 && Math.abs((1 - key.y) / 2 - 0.735) < 1e-3);
  });

  test(`${name}: hills stay under the headline`, () => {
    const box: Box = { x: 0.3, y: 0.6, w: 0.4, h: 0.25 };
    const hill: Point = [30, 26, -40];
    const top = (p: Pose) => project(p, aspect, hill).y;
    const make = (h: number) => horizonPose([10, 6, 17], { w: 10.6, h: 8.8 }, box, h, rad(40), aspect);
    const line = 0.45;
    assert.ok(top(make(line)) > 1 - line * 2, "it would stick out");
    assert.ok(top(under(line, make, top)) <= 1 - line * 2 + 0.02);
  });
}

test("travelling between two poses starts and ends on them", () => {
  const a = fitPose(slab, { az: 0.2, el: 0.6, fov: 0.5 }, { x: 0.4, y: 0.1, w: 0.5, h: 0.8 }, 1.6);
  const b = horizonPose([0, 6, 14], { w: 10, h: 9 }, { x: 0.4, y: 0.5, w: 0.2, h: 0.3 }, 0.4, 0.6, 1.6);
  for (const k of Object.keys(a) as (keyof Pose)[]) {
    assert.ok(Math.abs(mixPose(a, b, 0)[k] - a[k]) < 1e-9);
    assert.ok(Math.abs(mixPose(a, b, 1)[k] - b[k]) < 1e-9);
  }
});
