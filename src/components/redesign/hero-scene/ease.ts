export const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

/** 0 before `start`, 1 after `start + duration`, linear in between. */
export const phase = (t: number, start: number, duration: number) => clamp01((t - start) / duration);

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeOutQuart = (t: number) => 1 - (1 - t) ** 4;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Ends slightly past 1 and settles back, like a lid swinging open. */
export function easeOutBack(t: number, overshoot = 1.25): number {
  const c3 = overshoot + 1;
  return 1 + c3 * (t - 1) ** 3 + overshoot * (t - 1) ** 2;
}
