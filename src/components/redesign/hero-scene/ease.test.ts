import { test } from "node:test";
import assert from "node:assert/strict";
import { easeOutBack, easeOutCubic, phase } from "./ease.ts";

test("phase is 0 before its window, 1 after, and linear inside", () => {
  assert.equal(phase(0.5, 1, 2), 0);
  assert.equal(phase(2, 1, 2), 0.5);
  assert.equal(phase(4, 1, 2), 1);
});

test("eases start at 0 and end at 1", () => {
  for (const f of [easeOutCubic, easeOutBack]) {
    assert.equal(f(0), 0);
    assert.ok(Math.abs(f(1) - 1) < 1e-9);
  }
});

test("easeOutBack overshoots before settling", () => {
  assert.ok(easeOutBack(0.7) > 1);
});
