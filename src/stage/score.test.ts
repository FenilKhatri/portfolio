import assert from "node:assert/strict";
import { test } from "node:test";
import { jobs, layers, principles } from "../content/lists.ts";
import { products } from "../content/work.ts";
import { Board } from "./board.ts";
import { flowFor, PROJECT_SEAT } from "./flows.ts";
import * as shapes from "./formations.ts";
import { makeGrid } from "./grid.ts";
import { moods } from "./mood.ts";
import { stops } from "./score.ts";

const grids = { high: makeGrid(144, 105, 1), lite: makeGrid(96, 70, 1.5) };

test("the stage and the page tell the same story in the same order", () => {
  const page = ["top", "intro", ...products.map((p) => p.id), ...layers.map((l) => l.id), "about", ...principles.map((p) => p.id), ...jobs.map((j) => j.id), "contact"];
  assert.deepEqual(stops.map((s) => s.id), page);
  assert.deepEqual(Object.keys(moods).sort(), [...page].sort());
});

test("each product's flow lights all of its steps, in order", () => {
  for (const g of Object.values(grids)) {
    for (const p of products) {
      const steps = flowFor(p.id, g, shapes.screenRect(g))
        .filter((b) => b.step)
        .sort((a, b) => a.at - b.at)
        .map((b) => b.step);
      assert.deepEqual(steps, p.steps.map((_, i) => i + 1), p.id);
    }
  }
});

test("flows play out on a real board and stay on it", () => {
  const g = grids.high;
  for (const p of products) {
    const board = new Board(g);
    board.form(shapes.screen(g, 1, PROJECT_SEAT), PROJECT_SEAT.x, PROJECT_SEAT.z, { instant: true });
    const beats = flowFor(p.id, g, shapes.screenRect(g)).sort((a, b) => a.at - b.at);
    assert.ok(beats[beats.length - 1].at < 6, "nobody waits long for the last step");
    for (let t = 0; t < 7; t += 1 / 60) {
      while (beats.length && beats[0].at <= t) beats.shift()!.play?.(board);
      board.step(1 / 60);
      for (const s of board.signals.filter((x) => x.path)) assert.ok(Math.abs(s.x) <= -g.left + 1 && Math.abs(s.z) <= -g.far + 1);
    }
    for (const h of board.drawn) assert.ok(Number.isFinite(h));
  }
});

test("every formation is sound on both boards", () => {
  const spot = { x: 0, z: 14 };
  for (const g of Object.values(grids)) {
    const all = [
      shapes.dusk(g, spot),
      shapes.dunes(g, spot),
      shapes.screen(g, 1, spot, [[27, 20, 9, 8]]),
      ...[0, 1, 2, 3].map((i) => shapes.terraces(g, spot, i)),
      shapes.portrait(g, 4, spot, (u) => u),
      ...[0, 1, 2, 3].map((i) => shapes.method(g, spot, i)),
      ...[0, 1, 2, 3, 4].map((i) => shapes.stairs(g, i)),
      shapes.arena(g, spot),
    ];
    for (const f of all) {
      assert.equal(f.height.length, g.count);
      for (let i = 0; i < g.count; i++) assert.ok(f.height[i] > -4 && f.height[i] < 40 && f.light[i] >= 0 && f.light[i] < 2.5);
    }
  }
});
