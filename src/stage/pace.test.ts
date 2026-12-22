import assert from "node:assert/strict";
import { test } from "node:test";
import { Pace } from "./pace.ts";

/** Plays `seconds` of movement whose frames take as long as `gap` says for the present share. */
const move = (p: Pace, gap: (share: number) => number, seconds: number) => {
  for (let t = 0; t < seconds * 1000; ) {
    const g = gap(p.share);
    t += g;
    p.moved(g);
  }
};
/** A 60 Hz screen and a chip that needs `ms` for a picture in full. */
const chip = (ms: number) => (share: number) => Math.max(1, Math.ceil((ms * share * share) / 16.7)) * 16.7;

test("a machine that can draws every pixel, whatever the screen's rate", () => {
  for (const gap of [6.9, 11.1, 13.9, 16.7, 20]) {
    const p = new Pace(0.6);
    move(p, () => gap, 10);
    assert.equal(p.share, 1);
  }
});

test("gives way within half a second and then holds the rate", () => {
  const p = new Pace(0.5);
  move(p, chip(24), 0.7);
  assert.ok(p.share < 0.9);
  move(p, chip(24), 6);
  let late = 0;
  let frames = 0;
  move(p, (s) => {
    const g = chip(24)(s);
    frames++;
    if (g > 21) late++;
    return g;
  }, 20);
  assert.ok(late / frames < 0.06, `${late} of ${frames} late`);
  assert.ok(p.share > 0.7, `${p.share} is needlessly coarse`);
});

test("never coarser than allowed", () => {
  const p = new Pace(0.62);
  move(p, () => 40, 1.2);
  assert.ok(p.share >= 0.62);
  const q = new Pace(0.62);
  q.start(200);
  assert.equal(q.share, 0.62);
});

test("a pessimistic start is made up for", () => {
  const p = new Pace(0.6);
  p.start(40);
  assert.equal(p.share, 0.6);
  move(p, () => 16.7, 8);
  assert.equal(p.share, 1);
});

test("a hiccup now and then costs no sharpness", () => {
  const p = new Pace(0.6);
  let i = 0;
  move(p, () => (++i % 9 === 0 ? 90 : 16.7), 20);
  assert.equal(p.share, 1);
  for (let k = 0; k < 400; k++) p.moved(k % 80 === 40 ? 900 : 16.7);
  assert.equal(p.share, 1);
});

test("a browser that saves battery is not answered with a coarse picture", () => {
  const p = new Pace(0.6);
  move(p, () => 33.4, 10);
  assert.equal(p.share, 1);
  assert.equal(p.hopeless, false);
});

test("gives up only on a machine that stays a slide show at its lightest", () => {
  const stuck = new Pace(0.6);
  move(stuck, () => 90, 4);
  assert.equal(stuck.hopeless, false, "a busy moment is not enough");
  move(stuck, () => 90, 12);
  assert.equal(stuck.hopeless, true);
  for (const gap of [16.7, 33.4, 50]) {
    const p = new Pace(0.6);
    move(p, () => gap, 30);
    assert.equal(p.hopeless, false, `${gap} ms`);
  }
});

test("small movements in a full picture come at half the rate where the chip is too slow for more", () => {
  const slow = new Pace(0.6);
  for (let i = 0; i < 60; i++) slow.rested(33.4);
  assert.equal(slow.halved, true);
  const fine = new Pace(0.6);
  for (let i = 0; i < 600; i++) fine.rested(i % 10 === 0 ? 33.4 : 16.7);
  assert.equal(fine.halved, false);
});
