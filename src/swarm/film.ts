/**
 * The opening, in seconds from the moment the counter shows 100: the ring grows past the edges of the
 * screen, its dots fly through the room and become him, and then he becomes himself.
 */
export type Frame = {
  /** how far the dots are from the ring to the portrait */
  way: number;
  /** size of the ring, 1 as it was while counting */
  ring: number;
  /** how much of his name has come up, and how much of the photo is there */
  name: number;
  photo: number;
};

const ramp = (from: number, to: number, t: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const ease = (t: number) => t * t * (3 - 2 * t);

/** When the text comes in, when the photo begins to appear, and when all is done. */
export const SHOW = 1.55;
export const REVEAL = 1.95;
export const END = 3.35;

export function frameAt(t: number): Frame {
  const zoom = ramp(0, 1.3, t);
  return {
    way: ramp(0.1, 1.95, t),
    ring: 1 + 3.4 * zoom * zoom * zoom + 0.12 * Math.sin(Math.PI * ramp(0, 0.35, t)),
    name: ease(ramp(0.85, 1.75, t)),
    photo: ease(ramp(REVEAL, END, t)) * 0.55 + ramp(REVEAL, END, t) * 0.45,
  };
}

/** After the opening, or without one. */
export const settled: Frame = { way: 1, ring: 4.4, name: 1, photo: 1 };
