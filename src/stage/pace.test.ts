import assert from "node:assert/strict";
import { test } from "node:test";
import { Pace } from "./pace.ts";

/** Plays frames whose length depends on the ratio, and returns how long it took to settle. */
const watch = (p: Pace, gap: (ratio: number) => number, seconds: number) => {
  let changed = 0;
  for (let t = 0; t < seconds * 1000; ) {
    const g = gap(p.ratio);
    t += g;
    if (p.frame(g)) changed = t;
  }
  return changed;
};

test("starts at what the machine can afford", () => {
  const fast = new Pace(1.6, 0.7);
  fast.start(1.5);
  assert.equal(fast.ratio, 1.6);
  const middling = new Pace(1.6, 0.7);
  middling.start(7);
  assert.equal(middling.ratio, 1);
  const slow = new Pace(1.6, 0.7);
  slow.start(60);
  assert.equal(slow.ratio, 0.7);
});

test("leaves a smooth picture alone, whatever the screen's rate", () => {
  for (const gap of [11.5, 13.9, 16.7, 20]) {
    const p = new Pace(1.5, 0.7);
    assert.equal(watch(p, () => gap, 10), 0);
    assert.equal(p.ratio, 1.5);
  }
});

test("draws less when frames come late, and is done within two seconds", () => {
  const p = new Pace(1.6, 0.7);
  // a chip that needs 24 ms for the finest picture, on a 60 Hz screen
  const took = watch(p, (r) => Math.max(1, Math.ceil((24 * (r / 1.6) ** 2) / 16.7)) * 16.7, 10);
  assert.ok(took > 0 && took < 2000, `${took}`);
  assert.ok(p.ratio < 1.35 && p.ratio >= 0.7);
  assert.equal(watch(p, () => 16.7, 5), 0);
});

test("a hiccup now and then costs no sharpness", () => {
  const p = new Pace(1.6, 0.7);
  let i = 0;
  assert.equal(watch(p, () => (++i % 9 === 0 ? 90 : 16.7), 20), 0);
  assert.equal(p.lowered, false);
});

test("a browser that saves battery is not answered with a blurry picture", () => {
  const p = new Pace(1.6, 0.7);
  watch(p, () => 33.4, 10);
  assert.equal(p.ratio, 1.6);
});

test("one long pause says nothing about the drawing", () => {
  const p = new Pace(1.6, 0.7);
  for (let i = 0; i < 400; i++) p.frame(i % 80 === 40 ? 900 : 16.7);
  assert.equal(p.ratio, 1.6);
  assert.equal(p.hopeless, false);
});

test("gives up only on a machine that stays a slide show at its lightest", () => {
  const stuck = new Pace(1.6, 0.7);
  watch(stuck, () => 90, 4);
  assert.equal(stuck.hopeless, false, "a busy moment is not enough");
  watch(stuck, () => 90, 8);
  assert.equal(stuck.hopeless, true);

  for (const gap of [16.7, 33.4, 50]) {
    const p = new Pace(1.6, 0.7);
    watch(p, () => gap, 30);
    assert.equal(p.hopeless, false, `${gap} ms`);
  }
  const helped = new Pace(1.6, 0.7);
  watch(helped, (r) => 70 * (r / 1.6) ** 2, 30);
  assert.equal(helped.hopeless, false, "drawing less was enough");
});
