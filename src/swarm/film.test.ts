import assert from "node:assert/strict";
import { test } from "node:test";
import { END, frameAt, REVEAL, settled, SHOW } from "./film.ts";

test("it begins with the ring as it was while loading, and nothing else", () => {
  assert.deepEqual(frameAt(0), { way: 0, ring: 1, name: 0, photo: 0 });
});

test("it ends exactly where the page goes on", () => {
  assert.deepEqual(frameAt(END), settled);
  assert.deepEqual(frameAt(END + 5), settled);
});

test("he is there before he turns into the photo, and the text does not wait for that", () => {
  assert.ok(frameAt(REVEAL).way > 0.97);
  assert.equal(frameAt(REVEAL).photo, 0);
  assert.ok(SHOW < REVEAL);
});

test("nothing ever runs backwards, and the ring only grows once it lets go", () => {
  let before = frameAt(0);
  for (let t = 0.01; t <= END; t += 0.01) {
    const f = frameAt(t);
    for (const k of ["way", "name", "photo"] as const) assert.ok(f[k] >= before[k] - 1e-9 && f[k] <= 1, `${k} at ${t}`);
    if (t > 0.4) assert.ok(f.ring >= before.ring - 1e-9);
    before = f;
  }
});

test("the opening is short", () => {
  assert.ok(SHOW <= 1.6 && END <= 3.5);
});
