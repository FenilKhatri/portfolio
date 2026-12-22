/**
 * Everything the swarm can turn into. A shape gives each dot a place in a box: x and y from 0 to 1
 * from its top left corner, z in widths of the box towards the viewer. The dots of a shape are
 * sorted by height, every other shape upside down, so the same dots leave one shape at the bottom
 * first and fill the next one from the top.
 */
export type Shape = {
  /** x, y, z, brightness of every dot */
  place: Float32Array;
  /** in bytes: how much it belongs to an outline, whether it floats about, which plate of the stack it is on, spare */
  look: Uint8Array;
};

/** A picture as the browser hands it over: four bytes per point. */
export type Bitmap = { width: number; height: number; data: Uint8ClampedArray | Uint8Array };

/** What stands on a plate: its outline, and the heights at which it is repeated, in thicknesses of the plate. The top one is the brightest. */
export type Drawing = Bitmap & { floors: number[] };

/** Always the same row of random numbers, so the page looks the same every time. */
export function random(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** Around 0, mostly within -1 and 1. */
const bell = (next: () => number) => (next() + next() + next() - 1.5) * 1.16;

type Look = { tone?: number; rim?: number; free?: boolean; plate?: number };

class Dots {
  private readonly place: Float32Array;
  private readonly look: Uint8Array;
  private readonly count: number;
  private n = 0;

  constructor(count: number) {
    this.count = count;
    this.place = new Float32Array(count * 4);
    this.look = new Uint8Array(count * 4);
  }

  get left() {
    return this.count - this.n;
  }

  add(x: number, y: number, z: number, { tone = 0.5, rim = 0, free = false, plate = 0 }: Look = {}) {
    if (this.n >= this.count) return;
    const i = this.n++ * 4;
    this.place[i] = x;
    this.place[i + 1] = y;
    this.place[i + 2] = z;
    this.place[i + 3] = tone;
    this.look[i] = Math.round(Math.min(1, rim) * 255);
    this.look[i + 1] = free ? 255 : 0;
    this.look[i + 2] = plate;
  }

  /** The finished shape: top to bottom, or the other way round. */
  done(down: boolean, height = (x: number, y: number, plate: number) => y + plate * 0): Shape {
    const { count, place, look } = this;
    if (this.n < count) throw new Error(`${count - this.n} dots have no place`);
    const rows = 2048;
    const row = new Uint16Array(count);
    const starts = new Uint32Array(rows + 1);
    let [low, high] = [Infinity, -Infinity];
    const heights = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const h = (heights[i] = height(place[i * 4], place[i * 4 + 1], look[i * 4 + 2]));
      if (h < low) low = h;
      if (h > high) high = h;
    }
    for (let i = 0; i < count; i++) {
      const r = Math.min(rows - 1, Math.floor(((heights[i] - low) / (high - low || 1)) * rows));
      row[i] = down ? r : rows - 1 - r;
      starts[row[i] + 1]++;
    }
    for (let r = 0; r < rows; r++) starts[r + 1] += starts[r];
    const shape: Shape = { place: new Float32Array(count * 4), look: new Uint8Array(count * 4) };
    for (let i = 0; i < count; i++) {
      const to = starts[row[i]]++ * 4;
      shape.place.set(place.subarray(i * 4, i * 4 + 4), to);
      shape.look.set(look.subarray(i * 4, i * 4 + 4), to);
    }
    return shape;
  }
}

/**
 * Puts about `count` dots where `weight` is high, evenly and without a visible grid: every point of a
 * fine grid passes on to its neighbours what it is too dark or too light (Floyd and Steinberg).
 */
function stipple(columns: number, rows: number, count: number, weight: (x: number, y: number) => number, next: () => number, put: (x: number, y: number) => void) {
  const wish = new Float32Array(columns * rows);
  let sum = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) sum += wish[j * columns + i] = weight((i + 0.5) / columns, (j + 0.5) / rows);
  // a point holds one dot at most, so what the brightest have too much goes to all the others
  let k = count / Math.max(sum, 1e-6);
  for (let round = 0; round < 4; round++) {
    let there = 0;
    for (let i = 0; i < wish.length; i++) there += Math.min(0.97, wish[i] * k);
    k *= count / Math.max(there, 1e-6);
  }
  for (let i = 0; i < wish.length; i++) wish[i] = Math.min(0.97, wish[i] * k);
  for (let j = 0; j < rows; j++) {
    const s = j & 1 ? -1 : 1;
    for (let c = 0; c < columns; c++) {
      const i = s > 0 ? c : columns - 1 - c;
      const at = j * columns + i;
      const dot = wish[at] > 0.5 + (next() - 0.5) * 0.3 ? 1 : 0;
      const rest = wish[at] - dot;
      const ahead = i + s >= 0 && i + s < columns;
      const behind = i - s >= 0 && i - s < columns;
      if (ahead) wish[at + s] += (rest * 7) / 16;
      if (j + 1 < rows) {
        if (behind) wish[at + columns - s] += (rest * 3) / 16;
        wish[at + columns] += (rest * 5) / 16;
        if (ahead) wish[at + columns + s] += rest / 16;
      }
      if (dot) put((i + 0.5 + (next() - 0.5) * 0.9) / columns, (j + 0.5 + (next() - 0.5) * 0.9) / rows);
    }
  }
}

const reader = (map: Bitmap) => (x: number, y: number, channel: number) => {
  const i = Math.min(map.width - 1, Math.max(0, Math.floor(x * map.width)));
  const j = Math.min(map.height - 1, Math.max(0, Math.floor(y * map.height)));
  return map.data[(j * map.width + i) * 4 + channel] / 255;
};

/** The photo as dots: many where he is bright and along his outline, few in his hair and shirt. */
export function portrait(count: number, map: Bitmap, down: boolean): Shape {
  const next = random(11);
  const at = reader(map);
  const dots = new Dots(count);
  const columns = Math.round(Math.sqrt(count) * 2.2);
  const rows = Math.round((columns * map.height) / map.width);
  const edge: [number, number, number][] = [];
  stipple(
    columns,
    rows,
    count * 0.92,
    (x, y) => {
      const tone = at(x, y, 0);
      return at(x, y, 2) > 0.02 ? 0.055 + Math.pow(tone, 1.4) * 0.75 + at(x, y, 1) * 1.3 : 0;
    },
    next,
    (x, y) => {
      const [tone, rim, z] = [at(x, y, 0), at(x, y, 1), at(x, y, 2)];
      if (dots.left > count * 0.06) dots.add(x, y, z * 0.36 - 0.18, { tone, rim });
      if (rim > 0.5) edge.push([x, y, z]);
    }
  );
  // sparks that come off his shoulders and hair
  while (dots.left) {
    const [x, y, z] = edge[Math.floor(next() * edge.length)] ?? [0.5, 0.5, 0];
    const far = -Math.log(1 - next() * 0.98) * 0.045;
    const way = next() * Math.PI * 2;
    dots.add(x + Math.cos(way) * far, y + Math.sin(way) * far * 0.6 - far * 0.35, z * 0.36 - 0.18 + (next() - 0.5) * 0.3, { tone: 0.25 + next() * 0.6, free: true });
  }
  return dots.done(down);
}

/** His head alone, scanned in lines. `part` is the piece of the photo it shows: x, y, width, height. */
export function head(count: number, map: Bitmap, part: readonly [number, number, number, number], down: boolean): Shape {
  const next = random(23);
  const at = reader(map);
  const dots = new Dots(count);
  const [px, py, pw, ph] = part;
  const lines = Math.round(Math.sqrt(count) * 0.74);
  // how many points of a line are on him decides how close they can be
  let inside = 0;
  for (let j = 0; j < lines; j++) for (let i = 0; i < 100; i++) if (at(px + (pw * (i + 0.5)) / 100, py + (ph * (j + 0.5)) / lines, 2) > 0.02) inside++;
  const step = inside / 100 / (count * 0.9);
  for (let j = 0; j < lines; j++) {
    const y = (j + 0.5) / lines;
    for (let x = next() * step; x < 1; x += step) {
      const [u, v] = [px + pw * x, py + ph * y];
      const z = at(u, v, 2);
      if (z <= 0.02 || dots.left <= count * 0.08) continue;
      dots.add(x, y, z - 0.25, { tone: at(u, v, 0), rim: at(u, v, 1) });
    }
  }
  while (dots.left) dots.add(next() * 1.1 - 0.05, next() * 1.05, next() * 0.8 - 0.4, { tone: 0.2 + next() * 0.5, free: true });
  return dots.done(down);
}

/** A screen: dots in rows and columns, which take their colours from a picture, and some more floating around it. */
export function screen(count: number, shape: number, down: boolean): Shape & { columns: number } {
  const next = random(37);
  const dots = new Dots(count);
  const columns = Math.floor(Math.sqrt(count * 0.9 * shape));
  const rows = Math.floor((count * 0.9) / columns);
  for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++) dots.add((i + 0.5) / columns, (j + 0.5) / rows, 0, { tone: 0.6 });
  while (dots.left) {
    // most of them close to an edge, more below than above
    const side = next();
    const far = -Math.log(1 - next() * 0.985) * 0.035;
    const along = next();
    const [x, y] = side < 0.45 ? [along, 1 + far * 1.6] : side < 0.6 ? [along, -far * 1.6] : side < 0.8 ? [-far, along] : [1 + far, along];
    dots.add(x + bell(next) * 0.01, y + bell(next) * 0.012, (next() - 0.4) * 0.25, { tone: 0.2 + next() * 0.7, free: true });
  }
  return { ...dots.done(down), columns };
}

/**
 * Four plates above each other, one for every layer of a web product, each with a drawing on it.
 * Here x and y are places on the plate from -1 to 1 and z is its thickness; the shader sets the
 * plates up. Dots on plate 4 are the beam that goes through all of them.
 */
export function stack(count: number, drawings: Drawing[], down: boolean): Shape {
  const next = random(53);
  const dots = new Dots(count);
  const beam = Math.round(count * 0.05);
  const loose = Math.round(count * 0.04);
  const each = Math.floor((count - beam - loose) / drawings.length);
  const round = 0.2;
  drawings.forEach((drawing, plate) => {
    const until = dots.left - each;
    const at = reader(drawing);
    // the edge, above and below, with round corners
    const edge = Math.round(each * 0.34);
    for (let k = 0; k < edge; k++) {
      const along = (k + next()) / edge;
      const straight = 8 * (1 - round);
      const corner = Math.PI * 2 * round;
      let way = along * (straight + corner);
      let [x, y] = [0, 0];
      for (let side = 0; side < 4; side++) {
        const [cx, cy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][side];
        if (way < straight / 4) {
          const s = way - (1 - round);
          [x, y] = [cx - cy * s, cy + cx * s];
          break;
        }
        way -= straight / 4;
        if (way < corner / 4) {
          const a = way / round;
          const [ox, oy] = [cx * (1 - round) - cy * (1 - round), cy * (1 - round) + cx * (1 - round)];
          [x, y] = [ox + (cx * Math.cos(a) - cy * Math.sin(a)) * round, oy + (cy * Math.cos(a) + cx * Math.sin(a)) * round];
          break;
        }
        way -= corner / 4;
      }
      const z = next() < 0.62 ? 1 : next() < 0.7 ? -1 : next() * 2 - 1;
      dots.add(x * (1 - next() * 0.012), y * (1 - next() * 0.012), z, { tone: 0.5, rim: z === 1 ? 1 : 0.35, plate });
    }
    // the drawing, and a thin veil over the rest of the plate
    const grid = Math.round(Math.sqrt(each) * 1.9);
    stipple(
      grid,
      grid,
      dots.left - until,
      (x, y) => {
        const [a, b] = [Math.abs(x * 2 - 1), Math.abs(y * 2 - 1)];
        const off = Math.hypot(Math.max(0, a - (1 - round)), Math.max(0, b - (1 - round)));
        if (off > round * 0.96 || a > 0.985 || b > 0.985) return 0;
        return 0.1 + at(x, y, 0) * (1 + drawing.floors.length * 0.4);
      },
      next,
      (x, y) => {
        if (dots.left <= until) return;
        const ink = at(x, y, 0);
        const { floors } = drawing;
        const [low, high] = [floors[0], floors[floors.length - 1]];
        const s = next();
        // on one of its floors, or somewhere on the walls between them
        const z = ink < 0.5 ? 1 : floors.length < 2 || s < 0.42 ? high : s < 0.9 ? floors[Math.floor(next() * (floors.length - 1))] : low + next() * (high - low);
        dots.add(x * 2 - 1, y * 2 - 1, z, { tone: ink < 0.5 ? 0.06 : z === high ? 1 : floors.includes(z) ? 0.9 : 0.4, plate });
      }
    );
    while (dots.left > until) dots.add(next() * 1.8 - 0.9, next() * 1.8 - 0.9, 1, { tone: 0.06, plate });
  });
  while (dots.left > loose) dots.add(bell(next) * 0.012, next(), bell(next) * 0.012, { tone: 0.8, rim: 0.6, plate: 4 });
  while (dots.left) dots.add(bell(next) * 0.45, next(), bell(next) * 0.3, { tone: 0.2 + next() * 0.6, free: true, plate: 4 });
  return dots.done(down, (x, y, plate) => (plate < 4 ? (plate + 0.5) / drawings.length + y * 0.08 : y));
}

/** A line from top to bottom with a knot at every height in `stops`, which go from 0 to 1. The first one is where he is now, and shines most. */
export function path(count: number, stops: number[], down: boolean, width = 0.5): Shape {
  const next = random(71);
  const dots = new Dots(count);
  const knots = Math.round(count * 0.34);
  stops.forEach((stop, i) => {
    const share = Math.round((knots / (stops.length + 1.5)) * (i ? 1 : 2.5));
    for (let k = 0; k < share; k++) {
      const a = next() * Math.PI * 2;
      const ring = k % 5 ? 1 : Math.sqrt(next()) * 0.62;
      const r = ring * (i ? 0.115 : 0.18) * width * (1 + bell(next) * 0.05);
      dots.add(0.5 + Math.cos(a) * r, stop, Math.sin(a) * r, { tone: k % 5 ? 0.55 : 0.9, rim: i ? 0.45 : 1, plate: 1 });
    }
  });
  const last = stops[stops.length - 1] ?? 1;
  const line = Math.round(dots.left * 0.55);
  for (let k = 0; k < line; k++) dots.add(0.5 + bell(next) * 0.012 * width, next() * last, bell(next) * 0.012 * width, { tone: 0.35 + next() * 0.5, rim: 0.3 });
  // what falls along the line
  while (dots.left) {
    const far = -Math.log(1 - next() * 0.99) * 0.07 * width * (next() < 0.5 ? -1 : 1);
    dots.add(0.5 + far, next() * last, bell(next) * 0.15 * width, { tone: 0.15 + next() * 0.6, free: true });
  }
  return dots.done(down);
}

/** A character as a solid body: a front, a back and the walls between them. */
export function letter(count: number, drawing: Bitmap, down: boolean): Shape {
  const next = random(97);
  const at = reader(drawing);
  const dots = new Dots(count);
  const thick = 0.075;
  const grid = Math.round(Math.sqrt(count) * 2);
  const rows = Math.round((grid * drawing.height) / drawing.width);
  const step = 2 / drawing.width;
  const edgeAt = (x: number, y: number) => (at(x, y, 0) > 0.5 && (at(x - step, y, 0) < 0.5 || at(x + step, y, 0) < 0.5 || at(x, y - step, 0) < 0.5 || at(x, y + step, 0) < 0.5) ? 1 : 0);
  stipple(
    grid,
    rows,
    count * 0.92,
    (x, y) => (at(x, y, 0) > 0.5 ? 0.24 + edgeAt(x, y) * 2.4 : 0),
    next,
    (x, y) => {
      if (dots.left <= count * 0.06) return;
      const rim = edgeAt(x, y);
      const s = next();
      const z = rim ? (s < 0.55 ? thick : s < 0.8 ? -thick : (next() * 2 - 1) * thick) : s < 0.8 ? thick : -thick;
      dots.add(x, y, z, { tone: rim ? 0.6 : 0.3 + next() * 0.15, rim: rim * (z === thick ? 1 : 0.35) });
    }
  );
  while (dots.left) {
    const a = next() * Math.PI * 2;
    const r = 0.5 + -Math.log(1 - next() * 0.98) * 0.09;
    dots.add(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, bell(next) * 0.2, { tone: 0.2 + next() * 0.6, free: true });
  }
  return dots.done(down);
}

/** The ring of the opening, in no order at all. */
export function ring(count: number): Shape {
  const next = random(113);
  const dots = new Dots(count);
  while (dots.left) {
    const a = next() * Math.PI * 2;
    const stray = next();
    const r = 0.5 + (stray < 0.8 ? bell(next) * 0.006 : (stray < 0.95 ? 0.05 : 0.16) * bell(next));
    dots.add(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, bell(next) * (stray < 0.8 ? 0.01 : 0.2), { tone: 0.35 + next() * 0.6, rim: stray < 0.8 ? 0.5 : 0, free: stray >= 0.8 });
  }
  return dots.done(true, () => next());
}
