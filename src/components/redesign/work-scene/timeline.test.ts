import { test } from "node:test";
import assert from "node:assert/strict";
import { LEAD, restProgress, totalUnits, workFrame } from "./timeline.ts";

const N = 3;
const at = (u: number) => workFrame(u / totalUnits(N), N);

test("before the section starts, the laptop is still above and shut", () => {
  const f = workFrame(0, N);
  assert.equal(f.arrive, 0);
  assert.equal(f.open, 0);
  assert.equal(f.index, 0);
});

test("the laptop lands before its lid has finished opening", () => {
  const f = at(0.2);
  assert.equal(f.arrive, 1);
  assert.ok(f.open > 0 && f.open < 1);
});

test("while a project is on show, the lid is fully open and the screen bright", () => {
  for (let i = 0; i < N; i++) {
    const f = workFrame(restProgress(i, N), N);
    assert.equal(f.index, i);
    assert.ok(f.open > 0.99, `open ${f.open}`);
    assert.ok(f.screen > 0.99, `screen ${f.screen}`);
  }
});

test("between two projects the lid dips and the screen dims", () => {
  const f = at(LEAD + 1);
  assert.ok(f.open > 0.25 && f.open < 0.45, `open ${f.open}`);
  assert.ok(f.screen < 0.25, `screen ${f.screen}`);
});

test("the screen switches project exactly at the dip", () => {
  assert.equal(at(LEAD + 1 - 0.001).index, 0);
  assert.equal(at(LEAD + 1 + 0.001).index, 1);
});

test("at the end of the section the lid is shut on the last project", () => {
  const f = workFrame(1, N);
  assert.equal(f.index, N - 1);
  assert.equal(f.open, 0);
});

test("each project's progress bar fills during its turn", () => {
  const f = workFrame(restProgress(1, N), N);
  assert.equal(f.turns[0], 1);
  assert.ok(f.turns[1] > 0.3 && f.turns[1] < 0.7);
  assert.equal(f.turns[2], 0);
});
