import assert from "node:assert/strict";
import { test } from "node:test";
import { headings } from "./site.ts";
import { wide } from "./wide.ts";
import { products } from "./work.ts";

/** Real widths in em, measured in League Gothic with the letter spacing of the page. */
const real: Record<string, number> = {
  "All live.": 2.5, "Top to bottom.": 4.48, "Hi, I’m Fenil.": 3.57, "Intern to full-time.": 6.04, "Let’s build it.": 4.07,
  TravelBharat: 4.32, ElderNest: 3.11, FreshMart: 3.3,
};

test("a line is never wider than expected, and not much narrower", () => {
  for (const [line, w] of Object.entries(real)) {
    assert.ok(wide(line) >= w, `${line}: ${wide(line)} for ${w}`);
    assert.ok(wide(line) < w * 1.13, `${line}: ${wide(line)} for ${w}`);
  }
});

test("every heading and every project has been measured", () => {
  for (const line of [...Object.values(headings).map((h) => h[1]), ...products.map((p) => p.name)]) assert.ok(line in real, line);
});
