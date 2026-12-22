import assert from "node:assert/strict";
import { test } from "node:test";
import { KeyMotion } from "./motion.ts";
import type { KeyEvent, Seat } from "./motion.ts";

const seat = (x: number, z: number, floor = 0): Seat => ({ x, z, floor, hover: 4.6, tilt: [0.3, 0, 0] });

function run(key: KeyMotion, seconds: number, each?: () => void) {
  const events: KeyEvent[] = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    key.update(1 / 60, (e) => events.push(e));
    each?.();
  }
  return events;
}

test("it floats up to its place and stays there", () => {
  const key = new KeyMotion(seat(3, 4));
  run(key, 3);
  assert.ok(Math.abs(key.position.y - 4.6) < 0.5);
  assert.equal(key.position.x, 3);
});

test("a hop leaves, turns its label over, lands and pushes in, in that order", () => {
  const key = new KeyMotion(seat(0, 0));
  run(key, 2);
  key.goTo(seat(30, -10, 5));
  const events = run(key, 3);
  assert.deepEqual(events, ["leave", "flip", "strike"]);
  assert.equal(key.position.x, 30);
  assert.equal(key.position.z, -10);
  assert.ok(Math.abs(key.position.y - 9.6) < 0.5);
  assert.ok(!key.flying);
});

test("a new target in mid-air means it lands there instead", () => {
  const key = new KeyMotion(seat(0, 0));
  run(key, 1);
  key.goTo(seat(40, 0));
  run(key, 0.3);
  key.goTo(seat(-20, 5));
  const events = run(key, 3);
  assert.equal(events.filter((e) => e === "strike").length, 1);
  assert.equal(key.position.x, -20);
});

test("even the shortest tap goes all the way down, once, and comes back up", () => {
  const key = new KeyMotion(seat(0, 0));
  run(key, 2);
  key.press(true);
  key.press(false);
  let lowest = 9;
  const events = run(key, 2, () => (lowest = Math.min(lowest, key.position.y)));
  assert.deepEqual(events, ["strike"]);
  assert.ok(lowest < 0);
  assert.ok(key.position.y > 4);
});

test("held down it stays down, and strikes only once", () => {
  const key = new KeyMotion(seat(0, 0));
  run(key, 2);
  key.press(true);
  const events = run(key, 1.5);
  assert.deepEqual(events, ["strike"]);
  assert.ok(key.depth > 0.98);
  key.press(false);
  assert.deepEqual(run(key, 2), []);
  assert.ok(key.depth < 0.1);
});

test("presses in mid-air are ignored", () => {
  const key = new KeyMotion(seat(0, 0));
  run(key, 1);
  key.goTo(seat(40, 0));
  run(key, 0.2);
  key.press(true);
  key.press(false);
  assert.deepEqual(run(key, 3).filter((e) => e === "strike"), ["strike"]);
});
