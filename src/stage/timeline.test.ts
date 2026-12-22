import assert from "node:assert/strict";
import { test } from "node:test";
import { Heading, keyStop, locate } from "./timeline.ts";

const marks = [
  { id: "a", at: 0 },
  { id: "b", at: 1000 },
  { id: "c", at: 1500 },
];

test("the camera rests around each stop and travels in between", () => {
  assert.equal(locate(marks, 150).eased, 0);
  assert.equal(locate(marks, 500).eased, 0.5);
  assert.equal(locate(marks, 850).eased, 1);
  let last = -1;
  for (let y = 0; y < 1000; y += 10) {
    const { eased } = locate(marks, y);
    assert.ok(eased >= last);
    last = eased;
  }
});

test("scrolling past either end is harmless", () => {
  assert.deepEqual(locate(marks, -80), { from: 0, to: 1, raw: 0, eased: 0 });
  const end = locate(marks, 9999);
  assert.equal(end.from, 2);
  assert.equal(end.to, 2);
  assert.deepEqual(locate([], 10), { from: 0, to: 0, raw: 0, eased: 0 });
});

test("the key leaves early in the direction of travel", () => {
  assert.equal(keyStop(marks, { at: 300, way: 1 }), 0);
  assert.equal(keyStop(marks, { at: 360, way: 1 }), 1);
  assert.equal(keyStop(marks, { at: 700, way: -1 }), 1);
  assert.equal(keyStop(marks, { at: 640, way: -1 }), 0);
});

test("a link that jumps to a stop gets that stop, whichever way it came from", () => {
  for (const [i, m] of marks.entries()) for (const way of [1, -1] as const) assert.equal(keyStop(marks, { at: m.at, way }), i);
});

/** Replays a scroll and lists every stop the key heads for. */
function visits(ys: number[], slack = 60) {
  const heading = new Heading();
  const seen = [0];
  for (const y of ys) {
    // several frames can pass at the same position
    for (let k = 0; k < 3; k++) {
      const stop = keyStop(marks, heading.follow(y, slack));
      if (stop !== seen[seen.length - 1]) seen.push(stop);
    }
  }
  return seen;
}

test("resting halfway between two stops, the key makes one trip and stays", () => {
  assert.deepEqual(visits([200, 380, 500, 500, 500, 500]), [0, 1]);
});

test("a trembling hand doesn't make it jump back and forth", () => {
  assert.deepEqual(visits([300, 380, 340, 420, 380, 460, 420, 500]), [0, 1]);
});

test("really turning round brings it back", () => {
  assert.deepEqual(visits([300, 380, 460, 420, 330, 200, 100]), [0, 1, 0]);
});
