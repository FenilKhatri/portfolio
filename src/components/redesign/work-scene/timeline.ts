import { clamp01, easeInOutCubic, easeOutCubic, phase } from "../hero-scene/ease.ts";

/*
 * The pinned Selected work section, as a timeline in "units": one unit per project,
 * plus a lead-in (the laptop arrives and opens) and a tail (its lid shuts again).
 */

/** Units before the first project: the laptop flies in and opens. */
export const LEAD = 0.3;
/** Units after the last project: the lid shuts. */
export const TAIL = 0.3;
/** How far either side of a switch the lid dips, in units. */
const DIP = 0.2;

export const totalUnits = (n: number) => LEAD + n + TAIL;

export type WorkFrame = {
  /** which project is on screen */
  index: number;
  /** 0 → 1: the laptop flying in from above */
  arrive: number;
  /** 0 shut → 1 fully open */
  open: number;
  /** screen brightness, 0 → 1 */
  screen: number;
  /** each project's share of its own turn, 0 → 1 (progress bars) */
  turns: number[];
};

const smooth = (t: number) => t * t * (3 - 2 * t);

/** The state of the showcase at scroll progress `p` (0 → 1 across the pinned section) with `n` projects. */
export function workFrame(p: number, n: number): WorkFrame {
  const u = clamp01(p) * totalUnits(n);
  const arrive = easeOutCubic(phase(u, 0, 0.2));
  const opening = easeOutCubic(phase(u, 0.12, 0.18));
  const closing = easeInOutCubic(phase(u, LEAD + n, TAIL * 0.85));
  let dip = 0;
  for (let i = 1; i < n; i++) dip = Math.max(dip, 1 - Math.abs(u - (LEAD + i)) / DIP);
  const open = opening * (1 - 0.65 * smooth(clamp01(dip))) * (1 - closing);
  return {
    index: Math.min(Math.max(Math.floor(u - LEAD), 0), n - 1),
    arrive,
    open,
    screen: clamp01((open - 0.4) / 0.6),
    turns: Array.from({ length: n }, (_, i) => clamp01(u - LEAD - i)),
  };
}

/** Scroll progress at which project `i` is fully on show: the middle of its turn. */
export const restProgress = (i: number, n: number) => (LEAD + i + 0.5) / totalUnits(n);
