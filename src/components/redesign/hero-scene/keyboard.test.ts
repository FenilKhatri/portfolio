import { test } from "node:test";
import assert from "node:assert/strict";
import { layoutKeys } from "./keyboard.ts";

const rows = [
  [1, 1, 1, 1],
  [1.5, 1, 1.5],
  [1, 4, 1],
];
const depths = [0.1, 0.14, 0.14];
const width = 2;
const gap = 0.02;
const keys = layoutKeys(rows, width, depths, gap);
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

test("there is one key per entry", () => {
  assert.equal(keys.length, 10);
});

test("every row spans the full keyboard width", () => {
  let i = 0;
  for (const row of rows) {
    const rowKeys = keys.slice(i, i + row.length);
    i += row.length;
    const left = Math.min(...rowKeys.map((k) => k.x - k.w / 2));
    const right = Math.max(...rowKeys.map((k) => k.x + k.w / 2));
    assert.ok(close(left, -width / 2), `row starts at ${left}`);
    assert.ok(close(right, width / 2), `row ends at ${right}`);
  }
});

test("a wider key is proportionally wider", () => {
  const [wide, normal] = [keys[4], keys[5]];
  assert.ok(wide.w > normal.w * 1.4 && wide.w < normal.w * 1.6);
});

test("keys do not overlap within a row", () => {
  for (let k = 0; k < 3; k++) {
    assert.ok(keys[k].x + keys[k].w / 2 < keys[k + 1].x - keys[k + 1].w / 2);
  }
});

test("rows are centred front to back", () => {
  const total = depths.reduce((a, b) => a + b, 0) + gap * (depths.length - 1);
  const back = Math.min(...keys.map((k) => k.z - k.d / 2));
  const front = Math.max(...keys.map((k) => k.z + k.d / 2));
  assert.ok(close(back, -total / 2));
  assert.ok(close(front, total / 2));
});
