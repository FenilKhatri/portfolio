/**
 * About how wide a line in League Gothic capitals is, in em, and never less than it is: CSS can't
 * measure text, but needs to know this to make a line as large as the screen allows.
 */
export function wide(line: string): number {
  return [...line].reduce((sum, c) => sum + (/[IJ1\s.,:;!'’-]/i.test(c) ? 0.17 : 0.37), 0);
}
