import { test } from "node:test";
import assert from "node:assert/strict";
import { hoverColor } from "./brand.ts";

test("a brand colour that reads on the dark page is used as is", () => {
  assert.equal(hoverColor("61DAFB"), "#61DAFB");
  assert.equal(hoverColor("3178C6"), "#3178C6");
});

test("black brand colours (Next.js, Express) turn light so they stay visible", () => {
  assert.equal(hoverColor("000000"), "#f2efea");
  assert.equal(hoverColor("0A0A0A"), "#f2efea");
});
