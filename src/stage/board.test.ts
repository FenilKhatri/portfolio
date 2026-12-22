import assert from "node:assert/strict";
import { test } from "node:test";
import { Board } from "./board.ts";
import type { Formation } from "./board.ts";
import { cellAt, makeGrid } from "./grid.ts";
import type { Rect } from "./grid.ts";

const grid = makeGrid(48, 36, 1);
const plain = (height: number, extra: Partial<Formation> = {}): Formation => ({
  height: new Float32Array(grid.count).fill(height),
  light: new Float32Array(grid.count),
  slot: 0,
  traffic: 0,
  ...extra,
});
const run = (b: Board, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) b.step(1 / 60);
};
const at = (x: number, z: number) => cellAt(grid, x, z);

test("an instant formation is simply there", () => {
  const b = new Board(grid);
  b.form(plain(5), 0, 0, { instant: true });
  b.step(1 / 60);
  for (const h of b.drawn) assert.ok(Math.abs(h - 5) < 1e-3);
});

test("a new formation spreads from the key like a wave, then settles everywhere", () => {
  const b = new Board(grid);
  b.form(plain(0), 0, 0, { instant: true });
  b.form(plain(6), -20, 0, { speed: 40 });
  run(b, 0.45);
  assert.ok(b.drawn[at(-19.5, 0.5)] > 3, "near pins are up");
  assert.ok(Math.abs(b.drawn[at(20.5, 0.5)]) < 0.01, "far pins have not heard yet");
  run(b, 3);
  for (const h of b.drawn) assert.ok(Math.abs(h - 6) < 0.02);
});

test("a formation that arrives mid-wave wins", () => {
  const b = new Board(grid);
  b.form(plain(0), 0, 0, { instant: true });
  b.form(plain(6), -20, 0, { speed: 40 });
  run(b, 0.3);
  b.form(plain(-2), 20, 0, { speed: 40 });
  run(b, 4);
  for (const h of b.drawn) assert.ok(Math.abs(h + 2) < 0.02);
});

test("ripples pass and leave nothing behind", () => {
  const b = new Board(grid);
  b.form(plain(1), 0, 0, { instant: true });
  b.ripple(0, 0, { amp: 3 });
  let highest = 0;
  for (let t = 0; t < 1; t += 1 / 60) {
    b.step(1 / 60);
    highest = Math.max(highest, ...b.drawn);
  }
  assert.ok(highest > 2);
  run(b, 6);
  for (const h of b.drawn) assert.ok(Math.abs(h - 1) < 0.01);
});

test("nothing pokes through the key", () => {
  const b = new Board(grid);
  b.form(plain(4), 0, 0, { instant: true });
  b.press(0.5, 0.5, 4, -1.5);
  b.ripple(10, 0, { amp: 4 });
  for (let t = 0; t < 1.5; t += 1 / 60) {
    b.step(1 / 60);
    assert.ok(b.drawn[at(0.5, 0.5)] <= -1.5 + 1e-6);
    assert.ok(b.drawn[at(3.5, -2.5)] <= -1.5 + 1e-6);
  }
  assert.ok(b.drawn[at(8.5, 0.5)] > 3);
});

test("a picture shows on its own pins only", () => {
  const rect: Rect = [-6, -4, 12, 8];
  const b = new Board(grid);
  b.form(plain(0), 0, 0, { instant: true });
  b.form(plain(3, { slot: 2, rect }), 0, 0);
  run(b, 3);
  const [slot, shown] = [2, 1].map((channel) => (x: number, z: number) => b.info[at(x, z) * 4 + channel]);
  assert.equal(slot(0.5, 0.5), 2);
  assert.equal(shown(0.5, 0.5), 255, "fully faded in");
  assert.equal(slot(12.5, 0.5), 0);
});

test("colours come along, at once or with the wave", () => {
  const tint = new Uint8Array(grid.count * 4).fill(200);
  const b = new Board(grid);
  b.form(plain(0, { tint }), 0, 0, { instant: true });
  b.step(1 / 60);
  assert.ok(b.tint.every((v) => v === 200));
  b.form(plain(0), 0, 0);
  run(b, 4);
  for (let i = 0; i < grid.count; i++) assert.equal(b.tint[i * 4 + 3], 0, "no colour left");
});

test("signals only wander when they are let loose", () => {
  const lively = plain(1, { traffic: 30 });
  const calm = new Board(grid);
  calm.traffic = 0;
  calm.form(lively, 0, 0, { instant: true });
  run(calm, 2);
  assert.equal(calm.signals.length, 0);
  for (const h of calm.drawn) assert.ok(Math.abs(h - 1) < 1e-3);

  const loud = new Board(grid);
  loud.form(lively, 0, 0, { instant: true });
  run(loud, 2);
  assert.ok(loud.signals.length > 0);
});

test("the board comes to rest, and then has nothing new to draw", () => {
  const b = new Board(grid);
  b.form(plain(0), 0, 0, { instant: true });
  b.form(plain(5, { traffic: 20 }), 4, -3);
  b.ripple(3, 3);
  b.pointer.wanted = 1;
  run(b, 1);
  assert.equal(b.resting, false);
  b.traffic = 0;
  run(b, 9);
  assert.equal(b.resting, true);
  b.changed = b.tintChanged = false;
  run(b, 1);
  assert.equal(b.changed, false);
  assert.equal(b.tintChanged, false);
  for (const h of b.drawn) assert.equal(h, 5);

  b.ripple(0, 0);
  b.step(1 / 60);
  b.step(1 / 60);
  assert.equal(b.changed, true, "a ripple wakes it");
  assert.equal(b.resting, false);
});

test("a wave leaves no pin behind, wherever it starts", () => {
  for (const pitch of [1, 1.5]) {
    const g = makeGrid(30, 22, pitch);
    for (const [x, z, speed] of [[0, 0, 60], [0.5, 0.5, 60], [-7.5, 4.5, 30], [16, -9, 90], [40, 3, 77]]) {
      const b = new Board(g);
      const flat = (height: number): Formation => ({ height: new Float32Array(g.count).fill(height), light: new Float32Array(g.count), slot: 0, traffic: 0 });
      b.form(flat(0), 0, 0, { instant: true });
      b.form(flat(4), x, z, { speed });
      run(b, 8);
      for (const h of b.drawn) assert.equal(h, 4);
    }
  }
});

test("a signal follows its corners and then goes out", () => {
  const b = new Board(grid);
  b.form(plain(0), 0, 0, { instant: true });
  b.signal({ x: -10.5, z: 0.5, path: [[5.5, 0.5], [5.5, 10.5]], speed: 40, strength: 1.2, life: 9 });
  run(b, 0.75);
  assert.equal(b.signals.length, 0, "26 units at 40 a second");
  assert.ok(b.trail[at(5.5, 9.5)] > 0.5, "it got to the end");
  run(b, 6);
  assert.ok(Math.max(...b.trail) < 0.01);
});
