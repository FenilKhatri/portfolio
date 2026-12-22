import { END, frameAt, settled, SHOW } from "./film.ts";
import type { Frame } from "./film.ts";
import { holdsLight, program, sheet, texture } from "./gl.ts";
import type { Program, Sheet } from "./gl.ts";
import { Pace } from "./pace.ts";
import { clamp, placeAt, plan as planRoute } from "./route.ts";
import type { Leg } from "./route.ts";
import { backFragment, blurFragment, boxVertex, dotsFragment, dotsVertex, gatherFragment, hallFragment, photoFragment, screenFragment, sheetVertex, SPREAD, wordFragment } from "./shaders.ts";
import { head, letter, path, portrait, random, ring, screen, stack } from "./shapes.ts";
import type { Bitmap, Drawing, Shape } from "./shapes.ts";

/** A rectangle on the page, in px from its top left corner. */
export type Box = { x: number; y: number; w: number; h: number };

export type StopPlan = {
  kind: "portrait" | "screen" | "stack" | "head" | "path" | "letter";
  box: Box;
  /** what the dots turn into */
  photo?: HTMLImageElement;
  /** the colour this part of the page is lit in */
  light: string;
  /** where the dots pour through on their way here: x, width, and how much they have to (0 to 1) */
  thread: [number, number, number];
  /** heights of the knots of a path, from 0 to 1 */
  knots?: number[];
};

export type WordPlan = { text: string; box: Box; /** which stop it stands behind */ of: number };

export type Plan = {
  width: number;
  /** of the screen, without the browser's bars */
  height: number;
  /** of the whole page */
  page: number;
  /** how large everything is, 1 where the text has 16 px: dots grow with it */
  unit: number;
  stops: StopPlan[];
  words: WordPlan[];
};

export type Options = {
  canvas: HTMLCanvasElement;
  /** fewer dots and pixels, for phones */
  lite: boolean;
  /** less motion wanted: nothing moves by itself */
  still: boolean;
  /** the fonts of the giant words, narrow and less so: each word gets the one that fits its box better */
  fonts: string[];
  /** what the dots know about the portrait, see scripts/portrait.py */
  map: Bitmap;
  /** the drawings on the plates of the stack, and the character at the end */
  plates: Drawing[];
  at: Bitmap;
  scroll: () => number;
  events: { onGone: () => void; onShow: () => void };
};

const RGB = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const EMBER = "#ff4a26";
/** How much of a shape its dots cover on a laptop. Where they stand closer, on a small screen, they shine less. */
const COVER = { portrait: 0.077, screen: 0, stack: 0.093, head: 0.086, path: 0, letter: 0.17 } as const;
/** The piece of the photo that shows only his head: x, y, width, height. */
export const HEAD = [0.2, 0, 0.6, 0.4] as const;
/** The free dots and the plates come to rest when nobody has done anything for so many seconds. */
const AWAKE = 16;

type Stop = StopPlan & { shape: { place: WebGLBuffer; look: WebGLBuffer }; columns: number; made: string; map: WebGLTexture; source: string; ready: boolean; gone: () => void; there: number; awake: number };
type Word = WordPlan & { ink: WebGLTexture; made: string; area: Box };

/** Draws everything that lies behind the page's text: the hall, the giant words, the pictures and the swarm. */
export class Engine {
  private readonly gl: WebGL2RenderingContext;
  private readonly programs: Record<"dots" | "hall" | "gather" | "back" | "word" | "photo" | "screen" | "blur", Program>;
  private readonly count: number;
  private readonly seeds: WebGLBuffer;
  private readonly circle: { place: WebGLBuffer; look: WebGLBuffer };
  private readonly vao: WebGLVertexArrayObject;
  private readonly bare: WebGLVertexArrayObject;
  private readonly bright: boolean;
  private readonly sharp: { name: number; most: number } | null;
  private sheets: { hall: Sheet; near: [Sheet, Sheet]; far: [Sheet, Sheet]; all: Sheet; glow: Sheet } | null = null;

  private plan: Plan | null = null;
  private legs: Leg[] = [];
  private stops: Stop[] = [];
  private words: Word[] = [];
  private pace: Pace;
  private ratio = 1;
  private share = 1;
  /** how much taller than the screen the drawing is, above and below, so a fast scroll never outruns it */
  private pad = 0;

  private frame = 0;
  private last = 0;
  private running = false;
  private lost = false;
  private idle = 0;
  private quiet = 0;
  private y = 0;
  /** which shape the swarm is, and how far on the way to the next */
  at = 0;
  /** it has jumped to another section, and takes its time to arrive there */
  private hop = false;
  private time = 0;
  private lively = 1;
  private pointer = { x: 0, y: 0, there: false, moved: 99 };
  private hand = { x: 0, y: 0, on: 0, open: 0 };
  private lean = { x: 0, y: 0 };
  private litPlate = -1;
  private lit = { plate: -1, on: 0 };
  private over = -1;
  private film: { t: number; shown: boolean; counted: number; rate: number } | null = null;
  private asDots = 0;
  private wantsDots = false;

  constructor(private readonly options: Options) {
    const gl = options.canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no WebGL");
    this.gl = gl;
    if (options.still) this.lively = 0;
    this.pace = new Pace(options.lite ? 0.6 : 0.5);
    this.count = options.lite ? 22000 : 36000;
    this.bright = holdsLight(gl);
    const fine = gl.getExtension("EXT_texture_filter_anisotropic");
    this.sharp = fine && { name: fine.TEXTURE_MAX_ANISOTROPY_EXT, most: Math.min(8, gl.getParameter(fine.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) };
    this.programs = {
      dots: program(gl, dotsVertex, dotsFragment),
      hall: program(gl, sheetVertex, hallFragment),
      gather: program(gl, sheetVertex, gatherFragment),
      back: program(gl, sheetVertex, backFragment),
      word: program(gl, boxVertex, wordFragment),
      photo: program(gl, boxVertex, photoFragment),
      screen: program(gl, boxVertex, screenFragment),
      blur: program(gl, sheetVertex, blurFragment),
    };
    for (const p of Object.values(this.programs)) {
      gl.useProgram(p.use);
      Object.entries({ uHall: 0, uFrom: 0, uGlowing: 1, uInk: 2, uPic: 2, uNear: 3, uFar: 4, uPicA: 5, uPicB: 6 }).forEach(([name, unit]) => p.at[name] && gl.uniform1i(p.at[name], unit));
      if (p.at.uMore && p !== this.programs.dots) gl.uniform1f(p.at.uMore, 1);
    }
    const next = random(5);
    this.seeds = this.store(Float32Array.from({ length: this.count * 4 }, next));
    this.circle = this.keep(ring(this.count));
    this.vao = gl.createVertexArray()!;
    this.bare = gl.createVertexArray()!;
    gl.clearColor(0, 0, 0, 1);
    options.canvas.addEventListener("webglcontextlost", this.onLost);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    this.pause();
    this.options.events.onGone();
  };

  /* ---------- what is drawn ---------- */

  private store(data: BufferSource) {
    const { gl } = this;
    const b = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    return b;
  }

  private keep(shape: Shape) {
    return { place: this.store(shape.place as Float32Array<ArrayBuffer>), look: this.store(shape.look as Uint8Array<ArrayBuffer>) };
  }

  /** The dots of a stop, made anew only when something about it has changed. */
  private form(stop: Stop, index: number) {
    const { count, options } = this;
    const down = index % 2 === 1;
    const made = [stop.kind, index, stop.knots?.map((k) => k.toFixed(3)), stop.kind === "path" ? (stop.box.w / stop.box.h).toFixed(3) : (stop.box.w / stop.box.h).toFixed(1)].join();
    if (made === stop.made) return;
    stop.made = made;
    this.gl.deleteBuffer(stop.shape.place);
    this.gl.deleteBuffer(stop.shape.look);
    switch (stop.kind) {
      case "portrait":
        stop.shape = this.keep(portrait(count, options.map, down));
        break;
      case "head":
        stop.shape = this.keep(head(count, options.map, HEAD, down));
        break;
      case "screen": {
        const s = screen(count, stop.box.w / stop.box.h, down);
        stop.columns = s.columns;
        stop.shape = this.keep(s);
        break;
      }
      case "stack":
        stop.shape = this.keep(stack(count, options.plates, down));
        break;
      case "path":
        stop.shape = this.keep(path(count, stop.knots ?? [0, 1], down));
        break;
      case "letter":
        stop.shape = this.keep(letter(count, options.at, down));
        break;
    }
  }

  /** Draws a giant word at the size it has on the screen, stretched to the box the page gives it. */
  private set(word: Word) {
    const { gl } = this;
    const { box, text } = word;
    const m = box.h * 0.04;
    word.area = { x: box.x - m, y: box.y - m, w: box.w + m * 2, h: box.h + m * 2 };
    const k = Math.min(this.ratio, 3072 / word.area.w);
    const made = [text, box.w.toFixed(1), box.h.toFixed(1), k.toFixed(3)].join();
    if (made === word.made) return;
    word.made = made;
    const c = document.createElement("canvas");
    [c.width, c.height] = [Math.max(1, Math.round(word.area.w * k)), Math.max(1, Math.round(word.area.h * k))];
    const g = c.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#fff";
    const [best] = this.options.fonts
      .map((font) => {
        g.font = `200px ${font}`;
        const size = g.measureText(text);
        const wide = size.actualBoundingBoxRight + size.actualBoundingBoxLeft;
        const tall = g.measureText("H").actualBoundingBoxAscent;
        return { font, left: size.actualBoundingBoxLeft, wide, tall, off: Math.abs(Math.log(box.w / wide / (box.h / tall))) };
      })
      .sort((a, b) => a.off - b.off);
    const { wide, tall } = best;
    g.font = `200px ${best.font}`;
    g.scale(k, k);
    g.translate(m, m + box.h);
    g.scale(box.w / wide, box.h / tall);
    g.fillText(text, best.left, 0);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, word.ink);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  private load(stop: Stop) {
    const { gl } = this;
    const photo = stop.photo!;
    const put = () => {
      if (!photo.complete || !photo.naturalWidth || stop.source === photo.currentSrc || this.lost) return;
      const source = photo.currentSrc;
      photo
        .decode()
        .then(() => {
          if (this.lost || stop.source === source) return;
          stop.source = source;
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, stop.map);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
          gl.generateMipmap(gl.TEXTURE_2D);
          if (this.sharp) gl.texParameterf(gl.TEXTURE_2D, this.sharp.name, this.sharp.most);
          stop.ready = true;
          this.stir();
        })
        .catch(() => {});
    };
    put();
    photo.addEventListener("load", put);
    stop.gone = () => photo.removeEventListener("load", put);
  }

  /** Whether everything the first screen needs has arrived. */
  get ready() {
    return !this.stops.length || this.stops[0].ready;
  }

  /** Takes over what the page has laid out. */
  layout(plan: Plan) {
    const { gl } = this;
    const { lite } = this.options;
    this.plan = plan;
    this.legs = planRoute(plan.stops.map((s) => ({ top: s.box.y, height: s.box.h })), plan.height, plan.page);

    const most = lite ? 6e6 : 1e7;
    this.pad = Math.round(plan.height * (lite ? 0.18 : 0.13));
    this.ratio = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(most / (plan.width * (plan.height + this.pad * 2))));
    // the canvas has to begin on a whole pixel, or everything on it would be a little soft
    this.pad = Math.ceil(this.pad * this.ratio) / this.ratio;
    this.resize(this.share);

    const small = (by: number) => [Math.max(2, Math.round(plan.width / by)), Math.max(2, Math.round((plan.height + this.pad * 2) / by))] as const;
    const [near, far] = [small(4), small(11)];
    if (!this.sheets || this.sheets.near[0].w !== near[0] || this.sheets.near[0].h !== near[1]) {
      if (this.sheets) Object.values(this.sheets).flat().forEach((s) => (gl.deleteFramebuffer(s.into), gl.deleteTexture(s.map)));
      gl.activeTexture(gl.TEXTURE0);
      const make = (size: readonly [number, number]) => sheet(gl, size[0], size[1], this.bright);
      this.sheets = { hall: make(small(8)), near: [make(near), make(near)], far: [make(far), make(far)], all: make(near), glow: make(near) };
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    this.words = plan.words.map((w, i) => ({ ...(this.words[i] ?? { made: "", area: w.box, ink: texture(gl, true) }), ...w }));
    this.words.forEach((w) => this.set(w));
    this.stops = plan.stops.map((s, i) => {
      const known = this.stops[i];
      if (known && known.kind === s.kind && known.photo === s.photo) return Object.assign(known, s);
      known?.gone();
      gl.activeTexture(gl.TEXTURE2);
      const map = texture(gl, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.generateMipmap(gl.TEXTURE_2D);
      const fresh: Stop = { ...s, shape: { place: gl.createBuffer()!, look: gl.createBuffer()! }, columns: 1, made: "", map, source: "", ready: !s.photo, gone: () => {}, there: 0, awake: 0 };
      if (s.photo) this.load(fresh);
      return fresh;
    });
    this.stir();
  }

  private resize(share: number) {
    const { canvas } = this.options;
    const { width, height } = this.plan!;
    const tall = height + this.pad * 2;
    this.share = share;
    const [w, h] = [Math.round(width * this.ratio * share), Math.round(tall * this.ratio * share)];
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${tall}px`;
  }

  /** Draws a few frames to see how fast this machine is. Returns false if it can't keep up at all. */
  start(film: boolean): boolean {
    const { gl } = this;
    this.y = this.options.scroll();
    this.at = placeAt(this.legs, this.y);
    if (this.options.still) this.at = Math.round(this.at);
    this.film = film ? { t: 0, shown: false, counted: 0, rate: 1 } : null;
    const pixel = new Uint8Array(4);
    let best = Infinity;
    for (let i = 0; i < 4; i++) {
      const begun = performance.now();
      this.update(1 / 60);
      this.draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i) best = Math.min(best, performance.now() - begun);
    }
    this.pace.start(best);
    if (best > 60) return false;
    this.resume();
    return true;
  }

  get playing() {
    return this.film !== null;
  }

  /** While loading: how much is there, from 0 to 1. The ring fills up, and at 1 the opening begins. */
  counted(share: number) {
    if (this.film) this.film.counted = share;
    this.stir();
  }

  /** Not a cut: the rest of the opening just goes by quickly. */
  skip() {
    if (this.film) this.film.rate = 4;
  }

  /* ---------- what the visitor does ---------- */

  resume() {
    if (this.running || this.lost) return;
    this.running = true;
    this.stir();
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Something happened: wake up, and stay awake for a while. */
  stir() {
    this.idle = 0;
    this.quiet = 0;
    if (!this.running || this.frame) return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  /** The pointer or a finger is here on the screen, or gone. */
  point(at: { x: number; y: number } | null) {
    const p = this.pointer;
    if (!at) p.there = false;
    else {
      if (!p.there || this.hand.on < 0.02) Object.assign(this.hand, at);
      if (Math.abs(at.x - p.x) + Math.abs(at.y - p.y) > 1) p.moved = 0;
      Object.assign(p, at, { there: true });
    }
    this.stir();
  }

  /** The pointer is on a stop that can be pressed, or on none. */
  hover(stop: number) {
    if (stop === this.over) return;
    this.over = stop;
    this.stir();
  }

  /** One plate of the stack is being read about, or none. */
  plate(which: number) {
    if (which === this.litPlate) return;
    this.litPlate = which;
    this.stir();
  }

  /** Shows him as dots, or as he is. */
  show(dots: boolean) {
    this.wantsDots = dots;
    this.stir();
  }

  /* ---------- running ---------- */

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.running) return;
    const gap = this.last ? now - this.last : 1000 / 60;
    const calm = this.idle > 3;
    // when only sparks move, thirty pictures a second are enough
    if (calm && this.last && gap < 30) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    if (this.last && !calm) {
      this.pace.moved(gap);
      if (this.pace.hopeless) return this.options.events.onGone();
    }
    this.last = now;
    const lively = this.update(Math.min(gap / 1000, 0.05));
    this.idle = lively ? 0 : this.idle + 1;
    const rest = this.idle > 3;
    const share = rest || this.pace.share > 0.86 ? 1 : this.pace.share;
    if (Math.abs(share - this.share) > 0.04 || (rest && this.share < 1)) this.resize(share);
    this.draw();
    if (this.lively > 0 || !rest) this.frame = requestAnimationFrame(this.tick);
  };

  private get now(): Frame {
    return this.film ? frameAt(this.film.t) : settled;
  }

  /** Moves everything on by `dt` seconds. Returns whether anything but the sparks still moves. */
  private update(dt: number): boolean {
    const plan = this.plan!;
    const { height, width } = plan;
    const { still } = this.options;
    const before = this.y;
    this.y = this.options.scroll();
    let busy = this.y !== before;
    const go = <K extends string>(o: Record<K, number>, key: K, to: number, rate: number, fine = 0.002) => {
      const d = to - o[key];
      if (Math.abs(d) < fine) o[key] = to;
      else {
        o[key] += d * (1 - Math.exp(-dt * rate));
        busy = true;
      }
    };

    if (this.film) {
      const f = this.film;
      if (f.counted >= 1) f.t += dt * f.rate;
      if (!f.shown && f.t >= SHOW) {
        f.shown = true;
        this.options.events.onShow();
      }
      if (f.t >= END) this.film = null;
      busy = true;
    }

    const place = placeAt(this.legs, this.y);
    // without flights a shape is simply there, or the next one is
    if (still) this.at = Math.round(place);
    else {
      // after a jump to another section only the last flight is shown
      if (Math.abs(place - this.at) > 1.5) {
        this.at = place - Math.sign(place - this.at);
        this.hop = true;
      }
      go(this as unknown as { at: number }, "at", place, this.hop ? 5 : 9, 0.0015);
      if (this.at === place) this.hop = false;
    }

    // the free dots go on for a while, and then settle down
    this.quiet = busy ? 0 : this.quiet + dt;
    const lively = still ? 0 : clamp((AWAKE - this.quiet) / 2.5);
    this.lively += (lively - this.lively) * (1 - Math.exp(-dt * 6));
    if (Math.abs(lively - this.lively) < 0.01) this.lively = lively;
    this.time += dt * this.lively;

    const p = this.pointer;
    p.moved += dt;
    const { hand, lean } = this;
    go(hand, "x", p.x, 13, 0.3);
    go(hand, "y", p.y, 13, 0.3);
    const busyHand = p.there && !still && !this.film;
    go(hand, "on", busyHand ? 1 : 0, 7);
    go(hand, "open", busyHand && p.moved < 0.9 ? 1 : 0, p.moved < 0.9 ? 8 : 3.2);
    go(lean, "x", p.there && !still ? (p.x / width - 0.5) * 2 : 0, 4);
    go(lean, "y", p.there && !still ? (p.y / height - 0.5) * 2 : 0, 4);
    if (this.litPlate >= 0) this.lit.plate = this.litPlate;
    go(this.lit, "on", this.litPlate >= 0 ? 1 : 0, 8);
    go(this as unknown as { asDots: number }, "asDots", this.wantsDots ? 1 : 0, 2.6);

    this.stops.forEach((s, i) => {
      if (s.photo && s.ready && s.there < 1) {
        s.there = Math.min(1, s.there + dt * 2.5);
        busy = true;
      }
      go(s, "awake", this.over === i ? 1 : 0, 9);
    });
    // the next shapes are made before they are needed, one at a time
    const needed = [Math.floor(this.at), Math.floor(this.at) + 1];
    const missing = [...needed, ...this.stops.keys()].find((i) => this.stops[i] && !this.stops[i].made);
    needed.forEach((i) => this.stops[i] && this.form(this.stops[i], i));
    if (missing !== undefined && (!this.film || !this.film.t)) this.form(this.stops[missing], missing);
    return busy;
  }

  /* ---------- drawing ---------- */

  /** How much of a stop's picture is finished. */
  private front(i: number): number {
    const s = this.stops[i];
    if (!s?.photo || !s.ready) return 0;
    if (i === 0) return this.now.photo * (1 - this.asDots) * Math.min(1, s.there * 1.01);
    return clamp((clamp(this.at - (i - 1)) - (1 - SPREAD) - 0.02) / (SPREAD - 0.02)) * s.there;
  }

  private turn(i: number): [number, number, number, number] {
    const s = this.stops[i];
    const { lean, time } = this;
    const { height, width } = this.plan!;
    const on = clamp((s.box.y + s.box.h / 2 - this.y) / height, -0.3, 1.3) - 0.5;
    switch (s.kind) {
      case "portrait": {
        const free = 1 - this.front(0) * 0.9;
        return [lean.x * 0.16 * free, lean.y * -0.05 * free, 1, 0];
      }
      case "screen": {
        const side = s.box.x + s.box.w / 2 < width * 0.47 ? 1 : s.box.x + s.box.w / 2 > width * 0.53 ? -1 : 0;
        return [side * 0.13 + lean.x * 0.06, on * -0.1 + lean.y * -0.03, 1, 1];
      }
      case "stack":
        return [lean.x * 0.14, lean.y * -0.05, 1, 2];
      case "head":
        return [0.04 - on * 0.3 + lean.x * 0.2, lean.y * -0.08, 0.6, 0.3];
      case "path":
        return [0, 0, 1, 3];
      case "letter":
        return [Math.sin(time * 0.45) * 0.34 + lean.x * 0.35, lean.y * -0.16, 1, 0.3];
    }
  }

  private draw() {
    const { gl, plan, sheets } = this;
    if (!plan || !sheets || this.lost) return;
    const { canvas } = this.options;
    const { width, height } = plan;
    const tall = height + this.pad * 2;
    const top = this.y - this.pad;
    canvas.style.transform = `translate3d(0, ${top}px, 0)`;
    const deep = Math.max(width, height) * 1.5;
    const px = this.ratio * this.share;
    const now = this.now;
    const { hand, time } = this;

    const last = this.stops.length - 1;
    const from = Math.min(Math.floor(this.at), last);
    const way = this.at - from;
    const on = (b: Box): Box => ({ ...b, y: b.y - top });
    const inView = (b: Box) => b.y < top + tall && b.y + b.h > top;
    const four = (at: WebGLUniformLocation | null, b: Box) => gl.uniform4f(at, b.x, b.y, b.w, b.h);
    /** Where a picture is open around the pointer. */
    const hole = (i: number): [number, number, number] => {
      const s = this.stops[i];
      if (!s.photo || hand.open < 0.02) return [0, 0, 0];
      const x = (hand.x - s.box.x) / s.box.w;
      const y = (hand.y + this.y - s.box.y) / s.box.h;
      const wide = (s.kind === "portrait" ? Math.max(70, s.box.w * 0.17) : Math.max(46, s.box.w * 0.085)) / s.box.w;
      if (x < -wide || x > 1 + wide || y < -0.3 || y > 1.3) return [0, 0, 0];
      return [x, y, wide * hand.open];
    };
    const bind = (unit: number, t: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
    };
    const into = (s: Sheet | null) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, s?.into ?? null);
      gl.viewport(0, 0, s?.w ?? canvas.width, s?.h ?? canvas.height);
    };
    const begin = (p: Program) => {
      gl.useProgram(p.use);
      if (p.at.uView) gl.uniform2f(p.at.uView, width, tall);
      if (p.at.uDeep) gl.uniform1f(p.at.uDeep, deep);
      if (p.at.uCanvas) gl.uniform2f(p.at.uCanvas, canvas.width, canvas.height);
      return p.at;
    };
    const fill = () => {
      gl.bindVertexArray(this.bare);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    /* the light this part of the page stands in */
    const lightOf = (i: number) => {
      const s = this.stops[clamp(i, 0, last)];
      const b = on(s.box);
      const wide = s.kind === "path" ? width * 0.3 : Math.max(b.w, Math.min(b.h, height)) * (s.kind === "screen" ? 0.74 : 0.62);
      const strength = { portrait: 0.2, screen: 0.2, stack: 0.17, head: 0.15, path: 0.13, letter: 0.24 }[s.kind];
      return { x: b.x + b.w / 2, y: s.kind === "portrait" ? b.y + b.h * 0.34 : s.kind === "path" ? this.pad + height / 2 : b.y + b.h / 2, r: wide, k: strength, c: RGB(s.light) };
    };
    const [la, lb] = [lightOf(from), lightOf(from + 1)];
    const s = way * way * (3 - 2 * way);
    const glow = { x: mix(la.x, lb.x, s), y: mix(la.y, lb.y, s), r: mix(la.r, lb.r, s), k: mix(la.k, lb.k, s), c: la.c.map((c, i) => mix(c, lb.c[i], s)) };
    if (this.film) glow.k *= clamp(this.film.t / 1.2) * 0.9 + 0.1;

    gl.disable(gl.BLEND);
    into(sheets.hall);
    let at = begin(this.programs.hall);
    gl.uniform2f(at.uPad, this.pad, height);
    gl.uniform1f(at.uTime, time);
    const cold = this.film ? 0.35 + 0.65 * clamp(this.film.t / 1.6) : 1;
    gl.uniform3f(at.uBeam, 0.066 * cold, 0.079 * cold, 0.178 * cold);
    gl.uniform4f(at.uGlow, glow.x, glow.y, glow.r, glow.k);
    gl.uniform3f(at.uGlowColour, glow.c[0], glow.c[1] * 0.75, glow.c[2] * 0.75);
    fill();

    /* the swarm: from one shape to the next */
    const counting = this.film !== null && now.way < 1;
    const a = this.stops[from];
    const b = this.stops[Math.min(from + 1, last)];
    const span = Math.min(width * 0.34, height * 0.34, 330) * now.ring;
    const circle: Box = { x: width / 2 - span / 2, y: this.pad + height / 2 - span / 2, w: span, h: span };
    const swarm = (size: number, gain: number) => {
      at = begin(this.programs.dots);
      gl.bindVertexArray(this.vao);
      const feed = (index: number, buffer: WebGLBuffer, bytes: boolean) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index, 4, bytes ? gl.UNSIGNED_BYTE : gl.FLOAT, bytes, 0, 0);
      };
      const [shapeA, shapeB] = counting ? [this.circle, a.shape] : [a.shape, b.shape];
      feed(0, shapeA.place, false);
      feed(1, shapeA.look, true);
      feed(2, shapeB.place, false);
      feed(3, shapeB.look, true);
      feed(4, this.seeds, false);
      const [ia, ib] = counting ? [-1, from] : [from, Math.min(from + 1, last)];
      const dress = (side: "A" | "B", i: number) => {
        if (i < 0) {
          four(at[`uBox${side}`], circle);
          gl.uniform4f(at[`uTurn${side}`], 0, 0, 1, 0.3);
          gl.uniform4f(at[`uShow${side}`], 0, 0, 0, 0);
          gl.uniform3f(at[`uLight${side}`], ...RGB(EMBER));
          gl.uniform4f(at[`uMore${side}`], 0, 0, 0, -1);
          gl.uniform1f(at[`uShine${side}`], this.options.lite ? 0.8 : 0.7);
          return;
        }
        const s = this.stops[i];
        four(at[`uBox${side}`], on(s.box));
        gl.uniform4f(at[`uTurn${side}`], ...this.turn(i));
        gl.uniform4f(at[`uShow${side}`], this.front(i), ...hole(i));
        gl.uniform3f(at[`uLight${side}`], ...RGB(s.light));
        const cover = (this.count * plan.unit * plan.unit) / (s.box.w * s.box.h);
        gl.uniform1f(at[`uShine${side}`], COVER[s.kind] ? clamp(Math.pow(COVER[s.kind] / cover, 0.65), 0.4, 1.4) : 1);
        gl.uniform4f(at[`uMore${side}`], s.box.w / s.columns, s.kind === "head" ? 1 : 0, Math.sin(time * 0.32) * 0.42 - 0.3, this.lit.on > 0.02 && s.kind === "stack" ? this.lit.plate : -1);
        bind(side === "A" ? 5 : 6, s.map);
      };
      dress("A", ia);
      dress("B", ib);
      gl.uniform1f(at.uTime, time);
      gl.uniform1f(at.uCount, this.count);
      gl.uniform1f(at.uOnWay, counting ? now.way : way);
      gl.uniform1f(at.uTurned, !counting && from % 2 ? 1 : 0);
      gl.uniform1f(at.uBurst, counting ? 1 : 0);
      gl.uniform3f(at.uThread, ...b.thread);
      gl.uniform3f(at.uMouse, hand.x, hand.y + this.pad, hand.on * (counting ? 0 : 1));
      gl.uniform3f(at.uPx, px, size, plan.unit);
      gl.uniform1f(at.uGain, gain);
      gl.uniform1f(at.uFill, this.film ? this.film.counted : 1);
      gl.uniform1f(at.uLoose, this.options.still ? 0 : 1);
      gl.drawArrays(gl.POINTS, 0, this.count);
    };

    /* what is bright, drawn small and blurred, is the light around it */
    const [n0, n1] = sheets.near;
    const [f0, f1] = sheets.far;
    into(n0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const screens = (only: number) =>
      this.stops.forEach((s, i) => {
        if (s.kind !== "screen" || !inView(s.box)) return;
        const front = this.front(i);
        if (front <= 0) return;
        at = begin(this.programs.screen);
        bind(2, s.map);
        four(at.uBox, on(s.box));
        const [yaw, pitch] = this.turn(i);
        gl.uniform2f(at.uTurn, yaw, pitch);
        const open = hole(i);
        gl.uniform4f(at.uShow, front, ...open);
        gl.uniform1f(at.uRest, front >= 1 && !open[2] ? 1 : 0);
        gl.uniform3f(at.uLight, ...RGB(s.light));
        gl.uniform1f(at.uAwake, s.awake);
        gl.uniform1f(at.uOnly, only);
        gl.uniform1f(at.uMore, only ? 1 : 1.22);
        fill();
      });
    screens(0.34);
    swarm(1.1 / 4 * (this.options.lite ? 1.05 : 1), 0.3);
    gl.disable(gl.BLEND);
    const blur = (source: Sheet, target: Sheet, x: number, y: number) => {
      into(target);
      at = begin(this.programs.blur);
      bind(0, source.map);
      gl.uniform2f(at.uStep, x / source.w, y / source.h);
      fill();
    };
    blur(n0, n1, 1, 0);
    blur(n1, n0, 0, 1);
    blur(n0, n1, 1.7, 0);
    blur(n1, n0, 0, 1.7);
    blur(n0, f1, 2, 0);
    blur(f1, f0, 0, 1);
    blur(f0, f1, 2, 0);
    blur(f1, f0, 0, 2);

    /* and now everything in full size */
    bind(0, sheets.hall.map);
    bind(3, n0.map);
    bind(4, f0.map);
    at = begin(this.programs.gather);
    [sheets.glow, sheets.all].forEach((s, i) => {
      into(s);
      gl.uniform1f(at.uWith, i);
      fill();
    });
    into(null);
    begin(this.programs.back);
    bind(1, sheets.all.map);
    fill();
    bind(1, sheets.glow.map);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    for (const w of this.words) {
      if (!inView(w.area)) continue;
      const lit = this.front(w.of);
      const s = this.stops[w.of];
      const there = w.of === 0 ? now.name : clamp((clamp(this.at - (w.of - 1)) - 0.12) / 0.5);
      if (there <= 0) continue;
      at = begin(this.programs.word);
      bind(2, w.ink);
      four(at.uBox, on(w.area));
      gl.uniform2f(at.uTurn, 0, 0);
      gl.uniform4f(at.uGlow, glow.x, glow.y, glow.r, glow.k);
      const l = RGB(s.light);
      const red = w.of === 0;
      const k = clamp(lit * 1.4 - 0.2);
      gl.uniform3f(at.uTop, mix(0.8, red ? 0.95 : l[0], k), mix(0.735, red ? 0.17 : l[1], k), mix(0.63, red ? 0.06 : l[2], k));
      gl.uniform3f(at.uFoot, mix(0.3, red ? 0.36 : l[0] * 0.4, k), mix(0.27, red ? 0.035 : l[1] * 0.36, k), mix(0.25, red ? 0.02 : l[2] * 0.36, k));
      gl.uniform1f(at.uThere, there);
      gl.uniform1f(at.uWarm, red ? 0.5 * (1 - k * 0.6) : 0);
      fill();
    }
    this.stops.forEach((s, i) => {
      if (s.kind !== "portrait" || !inView(s.box) || !s.ready) return;
      const dim = this.film ? clamp((now.way - 0.78) / 0.2) : 1;
      if (dim <= 0) return;
      at = begin(this.programs.photo);
      bind(2, s.map);
      four(at.uBox, on(s.box));
      // his outline lies behind the middle of the shape, and turns with it
      const [yaw, pitch] = this.turn(i);
      gl.uniform2f(at.uTurn, yaw, pitch);
      gl.uniform1f(at.uBehind, s.box.w * 0.14);
      const open = hole(i);
      const front = this.front(i);
      gl.uniform4f(at.uShow, front, ...open);
      gl.uniform1f(at.uRest, front >= 1 && !open[2] ? 1 : 0);
      gl.uniform1f(at.uDim, dim);
      fill();
    });
    screens(0);
    gl.blendFunc(gl.ONE, gl.ONE);
    swarm(px * (this.options.lite ? 0.8 : 0.96), 1);
    this.drawn++;
  }

  /** Frames drawn so far. */
  drawn = 0;

  /** Runs for some seconds in one go, for tests and stills. */
  advance(seconds: number) {
    for (let t = 0; t < seconds; t += 1 / 60) this.update(1 / 60);
    this.draw();
  }

  dispose() {
    this.pause();
    this.stops.forEach((s) => s.gone());
    this.options.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.lost = true;
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
