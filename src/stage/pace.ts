/** Milliseconds the graphics chip may spend on a frame. A 60 Hz screen allows 16.7 for everything. */
const BUDGET = 7;
/** Frames further apart than this are felt as lag. Screens run at 50 Hz and up. */
const LATE = 21;
/** Share of late frames that is too much. A single hiccup, like a picture arriving, stays below it. */
const TOO_MANY = 0.3;
/** How long to look before judging: ms of movement, and frames. */
const WINDOW = 450;
const FRAMES = 6;
/** Slower than this on average, in ms per frame, is a slide show. After so many looks in a row there is no point in going on. */
const SLIDES = 55;
const PATIENCE = 9;

/**
 * Decides how finely to draw, in device pixels per CSS pixel. It starts from a measurement on the
 * visitor's own machine and then watches the frames: down within half a second when they come late.
 */
export class Pace {
  ratio: number;
  readonly finest: number;
  private readonly coarsest: number;
  private time = 0;
  private frames = 0;
  private late = 0;
  /** the average when drawing less last helped, and the ratio at that point */
  private best = Infinity;
  private kept: number;
  private inVain = 0;
  private settled = false;
  private slides = 0;

  constructor(finest: number, coarsest: number) {
    this.finest = finest;
    this.coarsest = Math.min(coarsest, finest);
    this.ratio = this.kept = finest;
  }

  /** Whether late frames have already made it draw less. */
  get lowered() {
    return this.best < Infinity;
  }

  /** Even the coarsest picture has come far too slowly for several seconds. */
  get hopeless() {
    return this.slides >= PATIENCE;
  }

  /** Sets the start from a test drawing that took `ms` at a ratio of 1. The cost grows with the number of pixels. */
  start(ms: number) {
    this.ratio = this.kept = this.limit(Math.sqrt(BUDGET / Math.max(ms, 0.1)));
  }

  /** Call with the time since the previous frame of the same movement. Returns true when the ratio has changed. */
  frame(gap: number): boolean {
    this.time += gap;
    this.frames++;
    if (gap > LATE) this.late++;
    if (this.time < WINDOW || this.frames < FRAMES) return false;
    const average = this.time / this.frames;
    const share = this.late / this.frames;
    this.time = this.frames = this.late = 0;
    const least = this.settled || this.ratio <= this.coarsest;
    this.slides = least && average > SLIDES && share > 0.8 ? this.slides + 1 : 0;
    if (this.settled || share <= TOO_MANY) return false;
    if (average < this.best * 0.9) {
      this.best = average;
      this.kept = this.ratio;
      this.inVain = 0;
    } else if (++this.inVain >= 2) {
      // drawing less did not help: the browser itself holds frames back, e.g. to save battery
      this.settled = true;
      return this.set(this.kept);
    }
    return this.set(this.limit(this.ratio * Math.min(0.85, Math.max(0.6, Math.sqrt(15 / average)))));
  }

  private limit(ratio: number) {
    return Math.min(this.finest, Math.max(this.coarsest, ratio));
  }

  private set(ratio: number) {
    const changed = Math.abs(ratio - this.ratio) > 0.02;
    if (changed) this.ratio = ratio;
    return changed;
  }
}
