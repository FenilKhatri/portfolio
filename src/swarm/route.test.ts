import assert from "node:assert/strict";
import { test } from "node:test";
import { placeAt, plan } from "./route.ts";

const SCREEN = 900;
const stops = [
  { top: 100, height: 780 },
  { top: 1500, height: 520 },
  { top: 2400, height: 520 },
  { top: 3300, height: 900 },
  { top: 5200, height: 400 },
];
const PAGE = 5700;
const legs = plan(stops, SCREEN, PAGE);

test("the legs follow one another and never overlap", () => {
  assert.equal(legs.length, stops.length - 1);
  legs.forEach((l, i) => {
    assert.ok(l.from < l.to);
    if (i) assert.ok(l.from >= legs[i - 1].to);
  });
});

test("the swarm waits on the first screen, and has arrived at the end of the page", () => {
  assert.equal(placeAt(legs, 0), 0);
  assert.equal(placeAt(legs, 20), 0);
  assert.ok(placeAt(legs, SCREEN * 0.2) > 0);
  assert.equal(placeAt(legs, PAGE - SCREEN), stops.length - 1);
});

test("a picture is finished as soon as all of it is on the screen", () => {
  for (const i of [1, 2]) {
    const y = stops[i].top + stops[i].height - SCREEN;
    assert.ok(placeAt(legs, y + SCREEN * 0.05) >= i, `stop ${i}: ${placeAt(legs, y)}`);
  }
});

test("scrolling down never leads back", () => {
  let before = -1;
  for (let y = 0; y <= PAGE; y += 7) {
    const p = placeAt(legs, y);
    assert.ok(p >= before);
    before = p;
  }
});

test("stops that are close together still come one after the other", () => {
  const tight = plan([{ top: 0, height: 800 }, { top: 850, height: 100 }, { top: 960, height: 100 }, { top: 1070, height: 100 }], SCREEN, 2100);
  tight.forEach((l, i) => i && assert.ok(l.from >= tight[i - 1].to));
  assert.equal(placeAt(tight, 1200), 3);
});

test("a page shorter than the screen does not break it", () => {
  const legs = plan(stops, 6000, 5700);
  assert.ok(legs.every((l) => l.from < l.to && Number.isFinite(l.from)));
});
