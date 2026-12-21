import { test } from "node:test";
import assert from "node:assert/strict";
import { caretAt, cycleLength } from "./typing.ts";

const lines = [5, 3];
const cps = 10;
const pause = 2;

test("nothing is typed before the start", () => {
  assert.deepEqual(caretAt(-1, lines, cps, pause), { line: 0, col: 0, done: false });
  assert.deepEqual(caretAt(0, lines, cps, pause), { line: 0, col: 0, done: false });
});

test("the caret moves along the first line", () => {
  assert.deepEqual(caretAt(0.3, lines, cps, pause), { line: 0, col: 3, done: false });
});

test("the caret waits at the end of a line before the next one", () => {
  assert.deepEqual(caretAt(0.6, lines, cps, pause), { line: 0, col: 5, done: false });
});

test("the caret continues on the next line after the pause", () => {
  assert.deepEqual(caretAt(0.8, lines, cps, pause), { line: 1, col: 1, done: false });
});

test("empty lines still take a pause", () => {
  assert.deepEqual(caretAt(0.1, [0, 4], cps, pause), { line: 0, col: 0, done: false });
  assert.deepEqual(caretAt(0.3, [0, 4], cps, pause), { line: 1, col: 1, done: false });
});

test("the caret stops at the end of the last line", () => {
  assert.deepEqual(caretAt(5, lines, cps, pause), { line: 1, col: 3, done: true });
});

test("one loop is the typing time plus the hold", () => {
  assert.equal(cycleLength(lines, cps, pause, 4), 5);
});
