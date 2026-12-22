/** The way of the swarm down the page: from one shape to the next while the page scrolls between the two. */

export type Stop = { top: number; height: number };
/** Scroll positions between which the swarm moves on by one shape. */
export type Leg = { from: number; to: number };

export const clamp = (v: number, low = 0, high = 1) => Math.min(high, Math.max(low, v));

/**
 * A shape is finished when all of it has just come onto the screen, or, if it is tall, when it has
 * come far enough to be looked at. The swarm sets off a little more than half a screen earlier, but
 * never before it has finished the shape before. It leaves the first screen as soon as the page moves.
 */
export function plan(stops: Stop[], screen: number, page: number): Leg[] {
  const end = Math.max(1, page - screen - 2);
  let before = 0;
  return stops.slice(1).map(({ top, height }, i) => {
    const to = clamp(Math.min(top + height - screen * 0.97, top - screen * 0.4), before + 2, Math.max(before + 2, end));
    const from = Math.min(Math.max(i ? to - screen * 0.62 : 0, before + screen * 0.05), to - 1);
    before = to;
    return { from, to };
  });
}

/** Which shape the swarm is, and how far it is on the way to the next: 2.25 is a quarter of the way from the third to the fourth. */
export function placeAt(legs: Leg[], y: number): number {
  return legs.reduce((sum, l) => sum + clamp((y - l.from) / (l.to - l.from)), 0);
}
