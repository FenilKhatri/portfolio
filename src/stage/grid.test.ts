import assert from "node:assert/strict";
import { test } from "node:test";
import { cellAt, cellX, cellZ, inRect, makeGrid, rectDistance, snapRect } from "./grid.ts";

const grids = { high: makeGrid(144, 105, 1), lite: makeGrid(96, 70, 1.5) };

test("both boards cover the same ground", () => {
  const size = (g: (typeof grids)["high"]) => [g.cols * g.pitch, g.rows * g.pitch, g.left, g.far];
  assert.deepEqual(size(grids.high), size(grids.lite));
});

for (const [name, g] of Object.entries(grids)) {
  test(`${name}: a pin's centre leads back to the same pin`, () => {
    for (let i = 0; i < g.count; i++) assert.equal(cellAt(g, cellX(g, i), cellZ(g, i)), i);
  });

  test(`${name}: off the board there is no pin`, () => {
    assert.equal(cellAt(g, g.left - 0.1, 0), -1);
    assert.equal(cellAt(g, 0, -g.far + 0.1), -1);
  });

  test(`${name}: snapped rectangles never cut through a pin`, () => {
    const [x, z, w, d] = snapRect(g, [-20.3, -18.8, 56.2, 35.1]);
    for (const [edge, start] of [[x, g.left], [x + w, g.left], [z, g.far], [z + d, g.far]]) {
      const lines = (edge - start) / g.pitch;
      assert.ok(Math.abs(lines - Math.round(lines)) < 1e-9);
    }
  });
}

test("distance to a rectangle", () => {
  const r = [0, 0, 10, 4] as const;
  assert.equal(rectDistance(r, 5, 2), 0);
  assert.equal(rectDistance(r, 13, 8), 5);
  assert.ok(inRect(r, 9.9, 3.9) && !inRect(r, 10.1, 2) && inRect(r, 10.1, 2, 0.5));
});
