import assert from "node:assert/strict";
import { test } from "node:test";
import { head, letter, path, portrait, ring, screen, stack } from "./shapes.ts";
import type { Bitmap, Shape } from "./shapes.ts";

const COUNT = 6000;

/** A disc: bright in the middle, with an outline, as round as a ball. */
function disc(size = 200): Bitmap {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2, y - size / 2) / (size * 0.45);
      if (d >= 1) continue;
      const i = (y * size + x) * 4;
      data[i] = Math.max(8, 255 * (1 - d));
      data[i + 1] = d > 0.97 ? 255 : 0;
      data[i + 2] = Math.max(10, 255 * Math.sqrt(1 - d * d));
    }
  return { width: size, height: size, data };
}
const plate = { width: 40, height: 40, data: new Uint8Array(6400).fill(200), floors: [1, 4] };

const shapes: Record<string, (down: boolean) => Shape> = {
  portrait: (down) => portrait(COUNT, disc(), down),
  head: (down) => head(COUNT, disc(), [0.1, 0.1, 0.8, 0.8], down),
  screen: (down) => screen(COUNT, 1.6, down),
  stack: (down) => stack(COUNT, [plate, plate, plate, plate], down),
  path: (down) => path(COUNT, [0.02, 0.3, 0.6, 1], down),
  letter: (down) => letter(COUNT, disc(), down),
  ring: () => ring(COUNT),
};

const dotsOf = ({ place, look }: Shape) => Array.from({ length: place.length / 4 }, (_, i) => ({ x: place[i * 4], y: place[i * 4 + 1], z: place[i * 4 + 2], tone: place[i * 4 + 3], free: look[i * 4 + 1] > 0, plate: look[i * 4 + 2] }));

for (const [name, make] of Object.entries(shapes)) {
  test(`${name}: every dot has a place that is a number, and all but the free ones are in their box`, () => {
    const dots = dotsOf(make(true));
    assert.equal(dots.length, COUNT);
    for (const d of dots) {
      assert.ok([d.x, d.y, d.z, d.tone].every(Number.isFinite));
      assert.ok(d.tone >= 0 && d.tone <= 1);
      if (!d.free && name !== "stack") assert.ok(d.x > -0.05 && d.x < 1.05 && d.y > -0.05 && d.y < 1.05, `${d.x} ${d.y}`);
    }
  });
}

for (const name of ["portrait", "head", "screen", "path", "letter"]) {
  test(`${name}: the dots are sorted by height, either way round`, () => {
    const down = dotsOf(shapes[name](true)).map((d) => d.y);
    const up = dotsOf(shapes[name](false)).map((d) => d.y);
    const span = Math.max(...down) - Math.min(...down);
    for (let i = 1; i < COUNT; i++) {
      assert.ok(down[i] >= down[i - 1] - span / 1000);
      assert.ok(up[i] <= up[i - 1] + span / 1000);
    }
  });
}

test("the same shape twice is the same", () => {
  assert.deepEqual(portrait(COUNT, disc(), true), portrait(COUNT, disc(), true));
});

test("the portrait has more dots where he is bright, and none beside him", () => {
  const dots = dotsOf(portrait(COUNT, disc(), true)).filter((d) => !d.free);
  const off = (d: { x: number; y: number }) => Math.hypot(d.x - 0.5, d.y - 0.5) / 0.45;
  assert.ok(dots.every((d) => off(d) < 1.05));
  const inner = dots.filter((d) => off(d) < 0.3).length / 0.09;
  const outer = dots.filter((d) => off(d) > 0.6 && off(d) < 0.9).length / 0.45;
  assert.ok(inner > outer * 1.5, `${inner} ${outer}`);
});

test("the dots of a screen fill it evenly", () => {
  const s = screen(COUNT, 1.6, true);
  const dots = dotsOf(s).filter((d) => !d.free);
  assert.ok(dots.length > COUNT * 0.86);
  for (const [x, y] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) {
    const share = dots.filter((d) => d.x >= x && d.x < x + 0.5 && d.y >= y && d.y < y + 0.5).length / dots.length;
    assert.ok(Math.abs(share - 0.25) < 0.02, `${share}`);
  }
});

test("each plate of the stack has its share, and the upper ones come first", () => {
  const dots = dotsOf(stack(COUNT, [plate, plate, plate, plate], true));
  const parts = [0, 1, 2, 3].map((p) => dots.filter((d) => d.plate === p).length);
  for (const p of parts) assert.ok(Math.abs(p - parts[0]) < 3 && p > COUNT * 0.2);
  assert.ok(dots.some((d) => d.plate < 4 && d.z === 4) && dots.every((d) => d.plate === 4 || d.z <= 4));
  const middle = (p: number) => dots.reduce((sum, d, i) => (d.plate === p ? sum + i : sum), 0) / parts[p];
  assert.ok(middle(0) < middle(1) && middle(1) < middle(2) && middle(2) < middle(3));
});

test("the path has a knot at every stop, the first one the largest", () => {
  const stops = [0.02, 0.3, 0.6, 1];
  const dots = dotsOf(path(COUNT, stops, true)).filter((d) => d.plate === 1);
  const knots = stops.map((s) => dots.filter((d) => Math.abs(d.y - s) < 1e-6).length);
  assert.equal(knots.reduce((a, b) => a + b), dots.length);
  assert.ok(knots.slice(1).every((k) => k > 0 && k < knots[0]));
});
