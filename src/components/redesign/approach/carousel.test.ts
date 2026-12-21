import { test } from "node:test";
import assert from "node:assert/strict";
import { cardPose, shortestStep, slotsAround, swipe, wrap } from "./carousel.ts";

test("wrap keeps an index inside the list, both ways", () => {
  assert.equal(wrap(0, 4), 0);
  assert.equal(wrap(-1, 4), 3);
  assert.equal(wrap(5, 4), 1);
  assert.equal(wrap(-9, 4), 3);
});

test("slots around the first card show the last card on the left", () => {
  const slots = slotsAround(0, 4, 2);
  assert.deepEqual(slots.map((s) => s.offset), [-2, -1, 0, 1, 2]);
  assert.deepEqual(slots.map((s) => s.item), [2, 3, 0, 1, 2]);
  assert.deepEqual(slots.map((s) => s.key), [-2, -1, 0, 1, 2]);
});

test("going back past the start keeps counting, so each card keeps its identity while it moves", () => {
  const slots = slotsAround(-1, 4, 2);
  assert.deepEqual(slots.map((s) => s.item), [1, 2, 3, 0, 1]);
  assert.deepEqual(slots.map((s) => s.key), [-3, -2, -1, 0, 1]);
});

test("the centre card faces forward at full size", () => {
  const p = cardPose(0);
  assert.equal(p.x, 0);
  assert.equal(p.rotateY, 0);
  assert.equal(p.scale, 1);
  assert.equal(p.opacity, 1);
  assert.equal(p.dim, 0);
});

test("neighbours mirror each other and turn toward the centre", () => {
  const left = cardPose(-1);
  const right = cardPose(1);
  assert.equal(left.x, -right.x);
  assert.equal(left.rotateY, -right.rotateY);
  assert.ok(right.x > 0 && right.rotateY < 0);
  assert.ok(right.scale < 1 && right.dim > 0 && right.opacity === 1);
});

test("cards two away are hidden behind the others", () => {
  assert.equal(cardPose(2).opacity, 0);
  assert.equal(cardPose(-2).opacity, 0);
  assert.ok(cardPose(2).zIndex < cardPose(1).zIndex && cardPose(1).zIndex < cardPose(0).zIndex);
});

test("phones push the neighbours further out", () => {
  assert.ok(cardPose(1, true).x > cardPose(1).x);
});

test("a long or fast swipe moves one card; a short slow one does not", () => {
  assert.equal(swipe(-80, 0), 1);
  assert.equal(swipe(80, 0), -1);
  assert.equal(swipe(-20, -600), 1);
  assert.equal(swipe(20, 600), -1);
  assert.equal(swipe(-30, -100), 0);
});

test("jumping to a card takes the shorter way round", () => {
  assert.equal(shortestStep(0, 3, 4), -1);
  assert.equal(shortestStep(3, 0, 4), 1);
  assert.equal(shortestStep(0, 2, 4), 2);
  assert.equal(shortestStep(1, 1, 4), 0);
});
