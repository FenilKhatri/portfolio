/** Frames further apart than this, in ms, are felt as lag. Screens run at 50 Hz and up. */
const LATE = 21;
/** Share of late frames that is too much. A single hiccup, like a picture arriving, stays below it. */
const TOO_MANY = 0.3;
/** How long to look before judging: ms of movement, and frames. */
const WINDOW = 300;
const FRAMES = 6;
/** This many smooth frames in a row earn a finer picture. Beyond what was too much before, it takes several such rounds. */
const SMOOTH = 45;
const ROUNDS = 4;
/** Slower than this on average, in ms per frame, is a slide show. After so many looks in a row there is no point in going on. */
const SLIDES = 55;
const PATIENCE = 12;

/**
 * Decides how finely a moving picture is drawn, as a share of the screen's own pixels. It gives way
 * within a third of a second when frames come late, and takes the sharpness back when they don't.
 * A picture that stands still is always drawn in full; see Picture.
 */
export class Pace {
  /** share per axis for a moving picture, 1 at most */
  share = 1;
  /** a still picture in which small things move is drawn in full, but on slow machines only at every second chance */
  halved = false;
  private readonly least: number;
  /** a little less than what turned out to be too much, how many smooth rounds it has held, and how many it must before the next try */
  private ceiling = 1;
  private held = 0;
  private rounds = ROUNDS;
  private time = 0;
  private frames = 0;
  private late = 0;
  private smooth = 0;
  private slides = 0;
  private inVain = 0;
  /** average and share when giving way last helped */
  private best = Infinity;
  private kept = 1;
  private capped = false;
  private calm = { frames: 0, late: 0 };

  constructor(least: number) {
    this.least = Math.min(least, 1);
  }

  /** Even the coarsest picture has come far too slowly for several seconds. */
  get hopeless() {
    return this.slides >= PATIENCE;
  }

  /** Where to begin, for a machine whose test drawing took `ms` in full. */
  start(ms: number) {
    this.share = this.limit(Math.sqrt(11 / Math.max(ms, 0.1)));
  }

  /** Call for every frame of movement, with the time since the frame before. */
  moved(gap: number) {
    const late = gap > LATE;
    this.time += gap;
    this.frames++;
    if (late) {
      this.late++;
      this.smooth = 0;
    } else if (++this.smooth >= SMOOTH) {
      this.smooth = 0;
      this.best = Infinity;
      this.inVain = 0;
      this.capped = false;
      if (this.share >= this.ceiling && ++this.held >= this.rounds) {
        this.held = 0;
        this.ceiling = Math.min(1, this.ceiling + 0.03);
      }
      this.share = this.limit(Math.min(this.share * 1.08, this.ceiling));
    }
    if (this.time < WINDOW || this.frames < FRAMES) return;
    const average = this.time / this.frames;
    const share = this.late / this.frames;
    this.time = this.frames = this.late = 0;
    this.slides = (this.capped || this.share <= this.least) && average > SLIDES && share > 0.8 ? this.slides + 1 : 0;
    if (share <= TOO_MANY || this.capped) return;
    if (average < this.best * 0.9) {
      this.best = average;
      this.kept = this.share;
      this.inVain = 0;
    } else if (++this.inVain >= 2) {
      // drawing less does not help: the browser itself holds frames back, e.g. to save battery
      this.capped = true;
      this.share = this.kept;
      return;
    }
    this.ceiling = Math.max(this.least, this.share * 0.96);
    this.held = 0;
    this.rounds = Math.min(this.rounds * 2, 64);
    this.share = this.limit(this.share * Math.min(0.9, Math.max(0.7, Math.sqrt(15 / average))));
  }

  /** Call for every frame in which the picture stands and only small things move. */
  rested(gap: number) {
    if (this.halved) return;
    const c = this.calm;
    c.frames++;
    if (gap > LATE) c.late++;
    if (c.frames < 24) return;
    if (c.late / c.frames > TOO_MANY) this.halved = true;
    c.frames = c.late = 0;
  }

  private limit(share: number) {
    return Math.min(1, Math.max(this.least, share));
  }
}
