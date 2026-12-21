/** Where the typing caret is: on which line, after how many characters, and whether the code is finished. */
export type Caret = { line: number; col: number; done: boolean };

/**
 * Caret position `elapsed` seconds into typing out lines of the given lengths
 * at `cps` characters per second, resting `linePause` characters' worth of time
 * at the end of every line but the last.
 */
export function caretAt(elapsed: number, lineLengths: number[], cps: number, linePause: number): Caret {
  let budget = Math.max(elapsed, 0) * cps;
  const last = lineLengths.length - 1;
  for (let line = 0; line <= last; line++) {
    const len = lineLengths[line];
    if (budget < len) return { line, col: Math.floor(budget), done: false };
    budget -= len;
    if (line === last) return { line, col: len, done: true };
    if (budget < linePause) return { line, col: len, done: false };
    budget -= linePause;
  }
  return { line: 0, col: 0, done: false };
}

/** Seconds for one loop: typing everything, then holding the finished code for `hold` seconds. */
export function cycleLength(lineLengths: number[], cps: number, linePause: number, hold: number): number {
  const chars = lineLengths.reduce((sum, len) => sum + len, 0);
  return (chars + linePause * (lineLengths.length - 1)) / cps + hold;
}
