import { test } from "node:test";
import assert from "node:assert/strict";
import { pickQuality } from "./quality.ts";

const desktop = { reducedMotion: false, webgl: true, width: 1440, cores: 8, memory: 8 };

test("reduced motion gets the still image", () => {
  assert.equal(pickQuality({ ...desktop, reducedMotion: true }), "static");
});

test("no WebGL gets the still image", () => {
  assert.equal(pickQuality({ ...desktop, webgl: false }), "static");
});

test("data saver gets the still image", () => {
  assert.equal(pickQuality({ ...desktop, saveData: true }), "static");
});

test("a phone-width screen gets the lite scene", () => {
  assert.equal(pickQuality({ ...desktop, width: 390 }), "lite");
});

test("a tablet-width screen gets the lite scene", () => {
  assert.equal(pickQuality({ ...desktop, width: 768 }), "lite");
});

test("four CPU threads get the lite scene", () => {
  assert.equal(pickQuality({ ...desktop, cores: 4 }), "lite");
});

test("little memory gets the lite scene", () => {
  assert.equal(pickQuality({ ...desktop, memory: 2 }), "lite");
});

test("a capable desktop gets the full scene", () => {
  assert.equal(pickQuality(desktop), "full");
});

test("browsers that hide cores and memory get the full scene on a wide screen", () => {
  assert.equal(pickQuality({ reducedMotion: false, webgl: true, width: 1440 }), "full");
});
