import { clamp } from "./noise.ts";

/** A stop on the page and the scroll position where it is centred. */
export type Mark<Id extends string = string> = { id: Id; at: number };

/** Share of the way between two stops where nothing moves yet, so each stop has room to be read. */
const REST = 0.2;

/** Which two stops the page is between, how far along it is (0 to 1), and the same eased for the camera. */
export function locate(marks: readonly Mark[], y: number): { from: number; to: number; raw: number; eased: number } {
  if (marks.length === 0) return { from: 0, to: 0, raw: 0, eased: 0 };
  let i = 0;
  while (i < marks.length - 1 && y >= marks[i + 1].at) i++;
  const next = Math.min(i + 1, marks.length - 1);
  const span = marks[next].at - marks[i].at;
  const raw = span > 0 ? clamp((y - marks[i].at) / span, 0, 1) : 0;
  const t = clamp((raw - REST) / (1 - REST * 2), 0, 1);
  return { from: i, to: next, raw, eased: t * t * t * (t * (t * 6 - 15) + 10) };
}

/**
 * Which way the page is moving, and how far it has come. A small slip back doesn't count as turning
 * round, and until it does, the page is treated as still being where it got to.
 */
export class Heading {
  way: 1 | -1 = 1;
  at = 0;

  /** `slack` is how far back, in px, before it counts. */
  follow(y: number, slack: number) {
    if ((y - this.at) * this.way >= 0) this.at = y;
    else if (Math.abs(y - this.at) > slack) {
      this.way = y > this.at ? 1 : -1;
      this.at = y;
    }
    return this;
  }
}

/**
 * The stop the key belongs to. It leaves early in the direction of travel, so it lands about when
 * the camera arrives.
 */
export function keyStop(marks: readonly Mark[], { at, way }: Pick<Heading, "at" | "way">): number {
  const { from, to, raw } = locate(marks, at);
  return raw > (way > 0 ? 0.34 : 0.66) ? to : from;
}
