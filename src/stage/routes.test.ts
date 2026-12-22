import assert from "node:assert/strict";
import { test } from "node:test";
import { cellAt, makeGrid } from "./grid.ts";
import { layRoute, lightAt, MIDDLE, POINTS } from "./routes.ts";
import { stops } from "./score.ts";
import type { StopId } from "./score.ts";
import type { Formation } from "./board.ts";

const seat = { x: 0, z: 14, floor: 0, hover: 5, tilt: [0, 0, 0] as const };
const flat = (count: number, height: (i: number) => number = () => 0): Formation => ({ height: Float32Array.from({ length: count }, (_, i) => height(i)), light: new Float32Array(count), slot: 0, traffic: 0 });

test("every stop has a cable, whole and free of gaps, on both boards", () => {
  for (const grid of [makeGrid(144, 105, 1), makeGrid(96, 70, 1.5)]) {
    for (const { id } of stops) {
      const r = layRoute(id, seat, grid, flat(grid.count));
      assert.equal(r.points.length, POINTS * 4);
      assert.ok(r.points.every(Number.isFinite), id);
      for (let i = 1; i < POINTS; i++) {
        const d = Math.hypot(...[0, 1, 2].map((k) => r.points[i * 4 + k] - r.points[i * 4 - 4 + k]));
        assert.ok(d < 5, `${id}: ${d} apart at ${i}`);
      }
      assert.ok(r.coil[0] < r.coil[1]);
    }
  }
});

test("it hangs from the key and lies in a groove", () => {
  const grid = makeGrid(144, 105, 1);
  const f = flat(grid.count, () => 2);
  const r = layRoute("contact", seat, grid, f);
  assert.ok(r.points[MIDDLE * 4 + 1] > 3, "up at the key");
  const o = (MIDDLE - 30) * 4;
  const cell = cellAt(grid, r.points[o], r.points[o + 2]);
  assert.ok(f.height[cell] < 2, "pins made way");
  assert.ok(r.points[o + 1] > f.height[cell], "it lies on them, not in them");
  assert.ok(f.light[cell] > 0.2);
});

test("it climbs a step instead of cutting through it", () => {
  const grid = makeGrid(144, 105, 1);
  const f = flat(grid.count, (i) => (Math.floor(i / grid.cols) < 40 ? 9 : 0));
  const r = layRoute("contact", seat, grid, f);
  for (let i = 0; i < MIDDLE - 6; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => r.points[i * 4 + k]);
    const cell = cellAt(grid, x, z);
    if (cell >= 0) assert.ok(y > f.height[cell] - 0.05, `${i}: ${y} under ${f.height[cell]}`);
  }
});

test("the light moves on with the page and never jumps ahead of it", () => {
  const grid = makeGrid(96, 70, 1.5);
  for (const { id } of stops as { id: StopId }[]) {
    const r = layRoute(id, seat, grid, flat(grid.count));
    let last = lightAt(r, 0, 1);
    assert.equal(last, r.light.rest);
    for (let f = 0; f <= 0.34; f += 0.02) {
      const now = lightAt(r, f, 1);
      assert.ok(now >= last - 1e-9, id);
      last = now;
    }
    assert.ok(Math.abs(lightAt(r, 0.34, 1) - r.light.go) < 1e-6);
    assert.ok(Math.abs(lightAt(r, -0.34, -1) - r.light.come) < 1e-6);
  }
});

test("up the terraces the light climbs one layer per stop", () => {
  const grid = makeGrid(144, 105, 1);
  const rests = (["interface", "server", "data", "delivery"] as const).map((id) => layRoute(id, { ...seat, z: 24 }, grid, flat(grid.count)).light.rest);
  for (let i = 1; i < rests.length; i++) assert.ok(rests[i] > rests[i - 1] + 0.1, rests.join(" "));
});
