import { Color, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, PerspectiveCamera, Scene, Texture, Vector2, Vector3, Vector4, WebGLRenderer } from "three";
import type { ColorSpace, IUniform } from "three";
import { Board } from "./board.ts";
import type { Formation } from "./board.ts";
import { eyeOf, fitPose, horizonOf, horizonPose, mixPose, project, rad, samePose, under } from "./camera.ts";
import type { Box, Point, Pose } from "./camera.ts";
import { flowFor, PLINTHS, PROJECT_SEAT } from "./flows.ts";
import type { Beat } from "./flows.ts";
import * as shapes from "./formations.ts";
import { cellX, cellZ, makeGrid } from "./grid.ts";
import type { Grid } from "./grid.ts";
import { createKeycap } from "./keycap.ts";
import type { Keycap } from "./keycap.ts";
import { moods } from "./mood.ts";
import { KEY_SIZE, KeyMotion } from "./motion.ts";
import type { Seat } from "./motion.ts";
import { clamp, lerp } from "./noise.ts";
import { Pace } from "./pace.ts";
import { Pins } from "./pins.ts";
import { stopIndex, stops } from "./score.ts";
import type { StopId } from "./score.ts";
import { Heading, keyStop, locate } from "./timeline.ts";
import type { Mark } from "./timeline.ts";

export type Tier = "high" | "lite";

/**
 * How finely the scene may be drawn, in device pixels per CSS pixel, and how many pixels in all.
 * Big monitors would otherwise ask for several times the work of a laptop for the same picture.
 */
const FINEST: Record<Tier, { ratio: number; pixels: number }> = {
  high: { ratio: 1.6, pixels: 3.7e6 },
  lite: { ratio: 2.2, pixels: 2e6 },
};
/** Below this the picture looks blurry, which is worse than a frame that comes late. Phone screens are finer, so they need more. */
const COARSEST: Record<Tier, number> = { high: 1, lite: 1.75 };
/** The test drawing is judged at this ratio. */
const JUDGED = 0.7;
/** A machine that needs longer than this for one frame, in ms, even drawn that coarsely, will never move smoothly. */
const HOPELESS = 24;
/** Screens faster than about 100 Hz get every second picture, unless a frame costs the graphics chip and the script less than this, in ms. */
const SWIFT = 2.5;
/** Seconds without input after which idle motion fades and the picture comes to rest. */
const LIVELY = 1.8;

/** What the page tells the stage about itself. Boxes are shares of the viewport. */
export type Layout = {
  width: number;
  height: number;
  marks: Mark<StopId>[];
  /** where each stop's subject should appear */
  frames: Partial<Record<StopId, Box>>;
  /** where each stop's text is */
  texts: Partial<Record<StopId, Box>>;
  /** height of the horizon on the opening and closing screens, as a share from the top */
  horizon: { top: number; contact: number };
};

type StageEvents = {
  /** the key has set off for another stop: the page clears the old text, unless the new stop shares it */
  onLeave: (index: number, at: { x: number; y: number }) => void;
  /** the key has landed on a stop: the page shows that stop's text */
  onArrive: (index: number, at: { x: number; y: number }) => void;
  /** any press of the key, with its position on screen in px */
  onStrike: (at: { x: number; y: number }, byVisitor: boolean) => void;
  /** a product flow reached a step */
  onStep: (step: number) => void;
  /** the opening key switched the lights */
  onLights: (on: boolean) => void;
  /** the key's place on screen, every frame it moves */
  onKey: (box: { x: number; y: number; size: number; shown: boolean }) => void;
  /** page background, as CSS colours, and the horizon in percent */
  onSky: (sky: string, haze: string, horizon: number) => void;
  /** no more 3D: the browser took the graphics away for good, or this machine can't keep up */
  onGone: () => void;
};

export type StageOptions = {
  canvas: HTMLCanvasElement;
  tier: Tier;
  /** the visitor asked for less motion */
  still: boolean;
  /** CSS family for the lettering on the key */
  font: string;
  pictures: { portrait: string; depth: string; travelbharat: string; eldernest: string; freshmart: string };
  events: StageEvents;
};

/** How brightly the lamp in the key burns when nobody presses it. */
const LAMP = 0.8;

const SLOTS = { travelbharat: 1, eldernest: 2, freshmart: 3, about: 4 } as const;

const lin = (hex: string, k = 1) => {
  const c = new Color().setStyle(hex);
  return new Vector3(c.r * k, c.g * k, c.b * k);
};

/** Every stop's colours as plain numbers: haze at dusk and by day, then sky at dusk and by day. */
const tones = Object.fromEntries(Object.entries(moods).map(([id, m]) => [id, [...m.haze, ...m.sky].flatMap((c) => new Color().setStyle(c).toArray())])) as Record<StopId, number[]>;

/** Where paint() keeps what: how far one can see (near, far), calm, the colours above, and the quiet area's box, softness and strength. */
const LOOK = { near: 0, far: 1, calm: 2, haze: 3, sky: 9, box: 15, soft: 19, amount: 21, count: 22 } as const;

/** Resolves when the browser has a moment to spare. */
const spare = () => new Promise<void>((done) => (window.requestIdleCallback ? window.requestIdleCallback(() => done(), { timeout: 1500 }) : window.setTimeout(done, 80)));

const seat = (x: number, z: number, hover: number, tilt: Seat["tilt"], floor = 0): Seat => ({ x, z, hover, tilt, floor });

const SEATS: Record<StopId, Seat> = {
  top: seat(10.5, 17, 6, [0.56, -0.2, 0.07]),
  intro: seat(24, 6, 4.4, [0.4, -0.25, 0.05]),
  travelbharat: seat(PROJECT_SEAT.x, PROJECT_SEAT.z, 4.6, [0.26, -0.1, 0.05]),
  eldernest: seat(PROJECT_SEAT.x, PROJECT_SEAT.z, 4.6, [0.26, 0.1, -0.04]),
  freshmart: seat(PROJECT_SEAT.x, PROJECT_SEAT.z, 4.6, [0.26, -0.1, 0.05]),
  interface: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  server: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  data: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  delivery: seat(0, 24, 4.6, [0.42, 0.28, 0]),
  about: seat(27, 18, 4.6, [0.2, -0.12, 0.05]),
  model: seat(29, 18, 4.4, [0.34, 0.22, 0]),
  slices: seat(-24, 15, 4.4, [0.34, 0.22, 0]),
  speed: seat(28, 20, 4.4, [0.34, 0.22, 0]),
  intent: seat(-11, 9, 4.4, [0.34, 0.22, 0]),
  infolabz: seat(shapes.stairSeat(0).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(0).y),
  brainybeam: seat(shapes.stairSeat(1).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(1).y),
  unified: seat(shapes.stairSeat(2).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(2).y),
  prestious: seat(shapes.stairSeat(3).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(3).y),
  upmetrics: seat(shapes.stairSeat(4).x, 0, 4.4, [0.44, -0.3, 0.04], shapes.stairSeat(4).y),
  contact: seat(0, 14, 6, [0.58, 0, 0]),
};

const keyPoints = (s: Seat): Point[] => {
  const y = s.floor + s.hover;
  const r = KEY_SIZE * 1.12;
  return [
    [s.x - r, y - 3, s.z - r],
    [s.x + r, y - 3, s.z - r],
    [s.x - r, y + 2.6, s.z + r],
    [s.x + r, y + 2.6, s.z + r],
    [s.x - r, y - 3, s.z + r],
    [s.x + r, y - 3, s.z + r],
  ];
};

const slab = (x: number, z: number, w: number, d: number, y: number): Point[] => [
  [x, y, z],
  [x + w, y, z],
  [x, y, z + d],
  [x + w, y, z + d],
];

/** What the camera has to get in for each of the four demonstrations. */
const SUBJECT: Record<"model" | "slices" | "speed" | "intent", Point[]> = {
  model: slab(-33, -29, 72, 36, 4),
  slices: slab(-33, -26, 69, 30, 8),
  speed: slab(-34, -29, 72, 38, 3),
  intent: [...slab(-9, -18, 26, 14, 0), [4, 13, -10]],
};

/** Runs the board, the key and the camera, and keeps them in step with the page's scroll. */
export class Stage {
  readonly grid: Grid;
  private readonly options: StageOptions;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 4, 700);
  private readonly board: Board;
  private readonly pins: Pins;
  private readonly cap: Keycap;
  private readonly key: KeyMotion;
  private readonly shared: Record<string, IUniform>;
  private readonly shapesMade = new Map<StopId, Formation>();
  private depthMap: { w: number; h: number; data: Uint8Array } | null = null;

  private layoutNow: Layout | null = null;
  private poses: Pose[] = [];
  private pose: Pose | null = null;
  private scrollY = 0;
  private stop = 0;
  private readonly heading = new Heading();
  private label = "";
  private flow: { beats: Beat[]; t: number } | null = null;
  private day = false;
  private dawn = { radius: 1e4, mix: 0 };
  private lamp = LAMP;
  /** the opening key asks to be pressed a few times: seconds until the next time, and how often still */
  private invite = 2.2;
  private invites = 3;
  /** seconds since something last happened, and how lively the scene still is */
  private idle = 0;
  private life = 1;
  private pressed = false;
  private sway = { x: 0, y: 0, tx: 0, ty: 0 };
  private pointerWasNear = false;
  private lastSky = "";
  /** the look of the scene as it is and as it should be; see LOOK */
  private readonly look = new Float32Array(LOOK.count);
  private readonly lookWanted = new Float32Array(LOOK.count);
  private quietSide = "";
  private painted = false;
  private readonly css = new Color();
  private frame = 0;
  private last = 0;
  private pace: Pace | null = null;
  /** true until the first frame after a rest, whose distance to the frame before says nothing */
  private woken = true;
  private running = false;
  private lost = false;
  private readonly vp = new Matrix4();
  /** with less motion there is nothing to animate, so frames are drawn only when something changed */
  private stale = 3;
  /** which pictures have arrived; until then their pins stand there bare */
  private readonly loaded = [false, false, false, false];

  constructor(options: StageOptions) {
    this.options = options;
    const { canvas, tier } = options;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    this.renderer.setClearColor(0x000000, 0);
    // the shaders write finished screen colours themselves
    this.renderer.outputColorSpace = "srgb-linear" as ColorSpace;
    this.grid = tier === "high" ? makeGrid(144, 105, 1) : makeGrid(96, 70, 1.5);

    const blank = () => new Texture();
    this.shared = {
      uSunDir: { value: new Vector3(-0.52, 0.64, -0.4).normalize() },
      uSunCol: { value: [lin("#8fa2ff", 1.25), lin("#fff1df", 2.35)] },
      uZenith: { value: [lin("#1a2a86"), lin("#c9d6ff")] },
      uHorizon: { value: [lin("#434eb6"), lin("#eef1ff")] },
      uFloor: { value: [lin("#0a0f33"), lin("#aab4dd")] },
      uFog: { value: [lin("#4650b8"), lin("#e4e9fb")] },
      uFogRange: { value: new Vector2(60, 150) },
      uExposure: { value: [1.05, 0.88] },
      uDawn: { value: new Vector4(0, 0, 1e4, 0) },
      uQuiet: { value: new Vector4(-9, -9, -9, 9) },
      uQuietSoft: { value: new Vector2(0.4, 0.4) },
      uQuietAmount: { value: 0 },
      uReach: { value: new Vector2(-this.grid.left, -this.grid.far) },
      uPinCol: { value: [lin("#262f78"), lin("#ffffff")] },
      uGlow: { value: [lin("#ffa472"), lin("#ff8f5c")] },
      uCalm: { value: 0 },
      uKey: { value: new Vector4(0, 0, 0, KEY_SIZE) },
      uKeyCol: { value: lin("#ff9a63") },
      uCap: { value: lin("#ff935c") },
      uCapDeep: { value: lin("#ff5420") },
      uInk: { value: lin("#141b57") },
      uKeyLight: { value: 0.8 },
      uKeyFloor: { value: 0 },
      uPicture: { value: [blank(), blank(), blank(), blank()] },
      uFrame: { value: [0, 1, 2, 3].map(() => new Vector4(0, 0, 1, 1)) },
      uReady: { value: [0, 0, 0, 0] },
    };
    this.board = new Board(this.grid);
    this.board.traffic = options.still ? 0 : 1;
    this.pins = new Pins(this.board, this.shared, tier === "high" ? { round: 2, sub: 3, steps: 14 } : { round: 1, sub: 2, steps: 9 });
    this.cap = createKeycap(this.shared, options.font);
    this.key = new KeyMotion(SEATS.top);
    this.key.still = options.still;
    this.scene.add(this.pins.group, this.cap.mesh);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  /* ---------- setting up ---------- */

  /**
   * Compiles shaders off the main thread where the browser can, then opens the show.
   * Returns false, with nothing shown yet, if this machine is too slow for it.
   */
  async start(startAt: number): Promise<boolean> {
    this.scrollY = startAt;
    this.setLabel(stops[0].label);
    const { maps } = this.pins;
    if (this.renderer.extensions.has("KHR_parallel_shader_compile")) {
      await Promise.all([this.renderer.compileAsync(this.scene, this.camera), this.renderer.compileAsync(maps.scene, maps.camera)]);
    } else {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.compile(maps.scene, maps.camera);
    }
    if (this.lost) return false;
    // a busy scene, drawn before anyone is watching
    const busy = this.poses[Math.min(stopIndex("travelbharat"), this.poses.length - 1)];
    this.size(Math.min(1, this.finest));
    if (this.measure(busy, 6) * Math.min(JUDGED, this.finest) ** 2 > HOPELESS) return false;
    this.setPace();
    this.stop = this.wantedStop();
    this.setLabel(stops[this.stop].label);
    const here = SEATS[stops[this.stop].id];
    if (this.options.still) {
      this.settle(this.stop);
    } else {
      this.key.seat = here;
      this.key.drop(46);
    }
    this.resume();
    void this.loadPictures().then(() => this.prepare());
    return true;
  }

  /** Draws the same frame a few times and waits for each. Returns, and remembers, what one takes in ms at a ratio of 1. */
  private measure(pose: Pose, times: number): number {
    const l = this.layoutNow!;
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    const own = this.pose;
    this.pose = { ...pose };
    let ms = Infinity;
    const begun = performance.now();
    // the first ones are slower: the chip is still waking up
    for (let i = 0; i < times && (i < 2 || performance.now() - begun < 160); i++) {
      const t = performance.now();
      this.board.changed = true;
      this.render();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i > 0) ms = Math.min(ms, performance.now() - t);
    }
    this.pose = own;
    ms /= this.renderer.getPixelRatio() ** 2;
    this.cost = ms / (l.width * l.height);
    return ms;
  }
  /** milliseconds per CSS pixel at a ratio of 1, once measured */
  private cost = 0;
  private sure = false;

  /**
   * At its first rest the stage has run for a while, so the chip is at full speed and a second
   * measurement is fairer. The picture stands still, so nobody sees it.
   */
  private secondLook() {
    this.sure = true;
    const { pace } = this;
    if (!pace || !this.pose || pace.lowered || pace.ratio === pace.finest) return;
    const before = this.cost;
    this.measure(this.pose, 3);
    if (this.cost < before) this.setPace();
    else this.cost = before;
    this.board.changed = true;
    this.render();
  }

  private get finest() {
    const l = this.layoutNow;
    const { ratio, pixels } = FINEST[this.options.tier];
    return Math.min(window.devicePixelRatio || 1, ratio, l ? Math.sqrt(pixels / (l.width * l.height)) : ratio);
  }

  /** Chooses how finely to draw in the present window. */
  private setPace() {
    const l = this.layoutNow;
    if (!l) return;
    this.pace = new Pace(this.finest, COARSEST[this.options.tier]);
    if (this.cost) this.pace.start(this.cost * l.width * l.height);
    this.resize();
  }

  private resize() {
    this.size(this.pace?.ratio ?? Math.min(1, this.finest));
  }

  private size(ratio: number) {
    const l = this.layoutNow;
    if (l) this.renderer.setDrawingBufferSize(l.width, l.height, ratio);
  }

  /** Makes everything the later stops need while there is time, so that arriving at one never has to wait for it. */
  private async prepare() {
    const texts = [...stops.map((s) => s.label), "Lights\non", "Lights\noff"];
    const jobs = [...texts.map((text) => () => this.cap.prepare(text, this.renderer)), ...stops.map(({ id }) => () => this.formationFor(id))];
    for (const job of jobs) {
      await spare();
      if (this.lost) return;
      job();
    }
  }

  private async loadPictures() {
    const { pictures } = this.options;
    const slots = [
      ["travelbharat", pictures.travelbharat],
      ["eldernest", pictures.eldernest],
      ["freshmart", pictures.freshmart],
      ["about", pictures.portrait],
    ] as const;
    const depth = fetch(pictures.depth)
      .then((r) => r.blob())
      .then((b) => createImageBitmap(b))
      .then((img) => {
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d", { willReadFrequently: true })!;
        g.drawImage(img, 0, 0);
        const px = g.getImageData(0, 0, img.width, img.height).data;
        const data = new Uint8Array(img.width * img.height);
        for (let i = 0; i < data.length; i++) data[i] = px[i * 4];
        this.depthMap = { w: img.width, h: img.height, data };
        this.shapesMade.delete("about");
        if (stops[this.stop].id === "about") this.reform();
        this.stir();
      })
      .catch(() => undefined);
    // the one the visitor will meet first comes first
    const away = (id: StopId) => Math.abs(stopIndex(id) - this.stop);
    for (const [id, url] of [...slots].sort((a, b) => away(a[0]) - away(b[0]))) {
      try {
        const blob = await (await fetch(url)).blob();
        const img = await createImageBitmap(blob);
        await spare();
        if (this.lost) return;
        const t = new Texture(img as unknown as HTMLImageElement);
        t.flipY = false;
        t.colorSpace = NoColorSpace;
        t.minFilter = LinearMipmapLinearFilter;
        t.magFilter = LinearFilter;
        t.anisotropy = 8;
        t.needsUpdate = true;
        this.renderer.initTexture(t);
        const i = SLOTS[id] - 1;
        (this.shared.uPicture.value as Texture[])[i] = t;
        this.loaded[i] = true;
        this.stir();
      } catch {
        // the board shows that slab blank; the page still has the picture's text and links
      }
    }
    await depth;
  }

  layout(next: Layout) {
    const resized = !this.layoutNow || this.layoutNow.width !== next.width || this.layoutNow.height !== next.height;
    this.layoutNow = next;
    if (resized) {
      this.camera.aspect = next.width / next.height;
      this.setPace();
    }
    const aspect = next.width / next.height;
    this.poses = next.marks.map((m) => this.poseFor(m.id, next, aspect));
    if (!this.pose && this.poses.length) this.pose = { ...this.poses[0] };
    const s = shapes.screenRect(this.grid);
    const p = shapes.portraitRect(this.grid);
    const frames = this.shared.uFrame.value as Vector4[];
    for (let i = 0; i < 3; i++) frames[i].set(s[0], s[1], 1 / s[2], 1 / s[3]);
    frames[3].set(p[0], p[1], 1 / p[2], 1 / p[3]);
    this.stir();
  }

  private poseFor(id: StopId, l: Layout, aspect: number): Pose {
    const box = l.frames[id] ?? { x: 0.5, y: 0.1, w: 0.45, h: 0.8 };
    const s = SEATS[id];
    const tall = aspect < 1;
    const screenRect = shapes.screenRect(this.grid);
    switch (id) {
      case "top":
      case "contact": {
        const line = id === "top" ? l.horizon.top : l.horizon.contact;
        // turned a little, so the eye never looks straight down the gaps between two rows of pins
        const az = rad(id === "top" ? -11 : 11);
        const look = (horizon: number) => horizonPose([s.x, s.floor + s.hover, s.z], { w: 10.6, h: 8.8 }, box, horizon, rad(tall ? 48 : 36), aspect, az);
        return under(line, look, (p) => this.skyline(p, id, aspect));
      }
      case "intro":
        return fitPose([...keyPoints(s), [s.x - 16, 0, s.z - 14], [s.x + 14, 0, s.z + 8]], { az: rad(-24), el: rad(24), fov: rad(34) }, box, aspect);
      case "travelbharat":
      case "eldernest":
      case "freshmart": {
        const plinths = id === "travelbharat" ? [] : PLINTHS[id];
        const pts = [...slab(...screenRect, shapes.SCREEN_HEIGHT), ...keyPoints(s), ...plinths.flatMap((p) => slab(...p, 2.4))];
        const az = id === "eldernest" ? 11 : id === "freshmart" ? -9 : -15;
        return fitPose(pts, { az: rad(az), el: rad(tall ? 58 : 50), fov: rad(30) }, box, aspect);
      }
      case "interface":
      case "server":
      case "data":
      case "delivery": {
        const i = stopIndex(id) - stopIndex("interface");
        const { x, w, front, deep, rise, count } = shapes.TERRACE;
        const pts = [...keyPoints(s), ...slab(x, front - deep * count, w, 0, rise * count + 1), ...slab(x, front, w, 0, 0)];
        return fitPose(pts, { az: rad(24 - i * 3), el: rad((tall ? 40 : 31) + i * 1.5), fov: rad(30) }, box, aspect);
      }
      case "about":
        return fitPose([...slab(...shapes.portraitRect(this.grid), 4), ...keyPoints(s)], { az: rad(12), el: rad(62), fov: rad(26) }, box, aspect);
      case "model":
      case "slices":
      case "speed":
      case "intent":
        return fitPose([...SUBJECT[id], ...keyPoints(s)], { az: rad(id === "slices" || id === "intent" ? 26 : 18), el: rad(tall ? 46 : 36), fov: rad(30) }, box, aspect);
      default: {
        const i = stopIndex(id) - stopIndex("infolabz");
        const { x, w, near, far, low, rise } = shapes.STAIR;
        const x0 = x + w * (i - 0.9);
        const pts = [...slab(x0, far, w * 2.8, near - far, low + rise * i), [x0, low + rise * Math.max(i - 1, 0) - 2, near] as Point, ...keyPoints(s)];
        return fitPose(pts, { az: rad(-27 + i * 2), el: rad(tall ? 30 : 25), fov: rad(30) }, box, aspect);
      }
    }
  }

  /** The highest point of a stop's board on screen, in clip space, leaving out what the haze hides. */
  private skyline(pose: Pose, id: StopId, aspect: number) {
    const { height } = this.formationFor(id);
    const [near, far] = moods[id].fog;
    const seen = pose.dist * lerp(near, far, 0.7);
    let top = -9;
    for (let i = 0; i < this.grid.count; i += 2) {
      const at = project(pose, aspect, [cellX(this.grid, i), height[i], cellZ(this.grid, i)]);
      if (at.depth > 1 && at.depth < seen && Math.abs(at.x) < 1.04 && at.y > top) top = at.y;
    }
    return top;
  }

  /* ---------- formations ---------- */

  private formationFor(id: StopId): Formation {
    const made = this.shapesMade.get(id);
    if (made) return made;
    const g = this.grid;
    const s = SEATS[id];
    let f: Formation;
    switch (id) {
      case "top":
        f = shapes.dusk(g, s);
        break;
      case "intro":
        f = shapes.dunes(g, s);
        break;
      case "travelbharat":
        f = shapes.screen(g, SLOTS.travelbharat, s);
        break;
      case "eldernest":
      case "freshmart":
        f = shapes.screen(g, SLOTS[id], s, PLINTHS[id]);
        break;
      case "interface":
      case "server":
      case "data":
      case "delivery":
        f = shapes.terraces(g, s, stopIndex(id) - stopIndex("interface"));
        break;
      case "about":
        f = shapes.portrait(g, SLOTS.about, s, this.depthAt);
        break;
      case "model":
      case "slices":
      case "speed":
      case "intent":
        f = shapes.method(g, s, stopIndex(id) - stopIndex("model"));
        break;
      case "contact":
        f = shapes.arena(g, s);
        break;
      default:
        f = shapes.stairs(g, stopIndex(id) - stopIndex("infolabz"));
    }
    this.shapesMade.set(id, f);
    return f;
  }

  private depthAt = (u: number, v: number) => {
    const d = this.depthMap;
    if (!d) return 0;
    const x = clamp(Math.floor(u * d.w), 0, d.w - 1);
    const y = clamp(Math.floor(v * d.h), 0, d.h - 1);
    return d.data[y * d.w + x] / 255;
  };

  private reform(instant = this.options.still) {
    const id = stops[this.stop].id;
    const s = SEATS[id];
    this.board.form(this.formationFor(id), s.x, s.z, { instant });
  }

  /** Puts everything at a stop at once, without the journey. */
  private settle(index: number) {
    this.stir();
    this.stop = index;
    this.key.goTo(SEATS[stops[index].id], true);
    this.setLabel(stops[index].label);
    this.reform(true);
    this.arrive();
    this.runFlow();
  }

  /* ---------- the key ---------- */

  private setLabel(text: string) {
    if (text === this.label) return;
    this.label = text;
    this.cap.setLabel(text);
  }

  /** The opening key names what it does next: switch the lights on, or off again. */
  private labelFor(index: number) {
    if (index === 0 && this.pressed) return this.day ? "Lights\noff" : "Lights\non";
    return stops[index].label;
  }

  private arrive() {
    this.options.events.onArrive(this.stop, this.keyOnScreen());
  }

  private keyOnScreen() {
    const l = this.layoutNow;
    if (!l || !this.pose) return { x: 0, y: 0 };
    const p = this.key.position;
    const at = project(this.pose, l.width / l.height, [p.x, p.y, p.z]);
    return { x: ((at.x + 1) / 2) * l.width, y: ((1 - at.y) / 2) * l.height };
  }

  press() {
    this.stir();
    if (this.options.still) this.strike(true);
    else this.key.press(true);
  }

  release() {
    this.stir();
    if (!this.options.still) this.key.press(false);
  }

  tap() {
    this.stir();
    if (this.options.still) this.strike(true);
    else this.key.tap();
  }

  /** The visitor's pointer over the key: it leans toward it. */
  attend(x: number, y: number) {
    this.key.attention.x = x;
    this.key.attention.y = y;
    this.stir();
  }

  private landing = false;

  private onKeyEvent = (e: "strike" | "flip" | "leave") => {
    if (e === "leave") this.landing = true;
    if (e === "flip") this.setLabel(this.labelFor(this.stop));
    if (e === "strike") {
      this.setLabel(this.labelFor(this.stop));
      this.strike(!this.landing);
      this.landing = false;
    }
  };

  private strike(byVisitor: boolean) {
    const { x, z } = this.key.position;
    const { still } = this.options;
    if (!still) this.lamp = 2.4;
    if (byVisitor && stops[this.stop].id === "top") {
      this.pressed = true;
      const on = !this.day;
      this.lights(on);
      this.options.events.onLights(on);
      // the cap turns over when the visitor lets go; until then it is pushed in and out of sight
      window.setTimeout(
        () => {
          this.setLabel(this.labelFor(this.stop));
          this.stir();
        },
        still ? 0 : 90
      );
    }
    if (!still) this.board.ripple(x, z, byVisitor ? { amp: 2.8, reach: 62, light: 1.1 } : { amp: 2.1, reach: 44 });
    if (!byVisitor) {
      this.reform();
      this.arrive();
    }
    this.options.events.onStrike(this.keyOnScreen(), byVisitor);
    this.runFlow();
  }

  private runFlow() {
    const id = stops[this.stop].id;
    const beats = flowFor(id, this.grid, shapes.screenRect(this.grid));
    if (!beats.length) {
      this.flow = null;
      if (id === "interface" || id === "server" || id === "data" || id === "delivery") this.runStack(stopIndex(id) - stopIndex("interface"));
      return;
    }
    if (this.options.still) {
      this.flow = null;
      this.options.events.onStep(3);
      return;
    }
    this.options.events.onStep(0);
    this.flow = { beats: [...beats].sort((a, b) => a.at - b.at), t: 0 };
  }

  /** Behind the button: light runs from the key back to the layer being talked about. */
  private runStack(layer: number) {
    if (this.options.still) return;
    const { front, deep, w } = shapes.TERRACE;
    const edge = front - layer * deep - 0.5;
    for (const [i, x] of [-12, -4, 4, 12].entries()) {
      this.board.signal({ x: x * 0.3, z: 18, path: [[x, 15], [x, edge], [i < 2 ? -w / 2 : w / 2, edge]], speed: 62, strength: 1.4, life: 6 });
    }
  }

  /* ---------- light switch ---------- */

  /** Day or dusk, spreading from the key, or from a point on screen (clip space). */
  lights(on: boolean, from?: { x: number; y: number }) {
    if (on === this.day) return;
    this.day = on;
    this.stir();
    const { x, z } = (from && this.boardAt(from.x, from.y)) ?? this.key.position;
    const d = this.shared.uDawn.value as Vector4;
    d.set(x, z, this.options.still ? 1e4 : 0, on ? 1 : 0);
    this.dawn.radius = d.z;
    if (this.options.still) this.dawn.mix = on ? 1 : 0;
  }

  /* ---------- input ---------- */

  scroll(y: number) {
    this.scrollY = y;
    this.stir();
  }

  /** Pointer in clip space; touch screens only call this for taps. */
  point(x: number, y: number, strength = 1) {
    const hit = this.boardAt(x, y);
    this.sway.tx = x;
    this.sway.ty = y;
    if (!this.options.still) this.stir();
    if (!hit || this.options.still) return;
    const p = this.board.pointer;
    // don't drag a dent across the board from wherever the pointer was last seen
    if (!this.pointerWasNear || p.amount < 0.02) {
      p.x = hit.x;
      p.z = hit.z;
    }
    p.x = hit.x;
    p.z = hit.z;
    p.wanted = strength;
    this.pointerWasNear = true;
  }

  /** A click on the board itself. */
  poke(x: number, y: number) {
    if (this.options.still) return;
    const hit = this.boardAt(x, y);
    if (hit) this.board.ripple(hit.x, hit.z, { amp: 1.7, reach: 24, band: 10, light: 0.8 });
    this.stir();
  }

  private boardAt(cx: number, cy: number) {
    if (!this.pose || !this.layoutNow) return null;
    const p = this.pose;
    const t = Math.tan(p.fov / 2);
    const aspect = this.layoutNow.width / this.layoutNow.height;
    const rx = (cx - p.ox) * t * aspect;
    const ry = (cy - p.oy) * t;
    const [sa, ca, se, ce] = [Math.sin(p.az), Math.cos(p.az), Math.sin(p.el), Math.cos(p.el)];
    const dx = rx * ca - ry * sa * se - sa * ce;
    const dy = ry * ce - se;
    const dz = -rx * sa - ry * ca * se - ca * ce;
    if (dy > -0.02) return null;
    const [ex, ey, ez] = eyeOf(p);
    const level = this.board.formation?.slot ? shapes.SCREEN_HEIGHT : 0.5;
    const k = (level - ey) / dy;
    return { x: ex + dx * k, z: ez + dz * k };
  }

  /* ---------- running ---------- */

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

  /** Something happened: start drawing again if the stage was at rest, and be lively for a while. */
  private stir() {
    this.idle = 0;
    this.stale = 3;
    if (!this.running || this.frame) return;
    this.woken = true;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.running) return;
    const gap = now - this.last;
    if (!this.woken && gap < 9.5 && !this.swift) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.last = now;
    if (!this.woken && this.pace) {
      if (this.pace.frame(gap)) this.resize();
      if (this.pace.hopeless) return this.options.events.onGone();
    }
    const begun = performance.now();
    this.update(this.woken ? 1 / 60 : Math.min(gap / 1000, 0.05));
    this.woken = false;
    this.render();
    this.work += (performance.now() - begun - this.work) * 0.05;
    if (!this.atRest()) this.frame = requestAnimationFrame(this.tick);
    else if (!this.sure) this.secondLook();
  };

  /** script time per frame in ms, smoothed */
  private work = SWIFT;

  private get swift() {
    const l = this.layoutNow;
    const ratio = this.pace?.ratio ?? 1;
    return this.options.tier === "high" && !!l && this.work < SWIFT && this.cost > 0 && this.cost * l.width * l.height * ratio * ratio < SWIFT;
  }

  /** Nothing on stage will change until somebody does something, so there is no need to keep drawing. */
  private atRest() {
    if (this.options.still) return --this.stale <= 0 && this.wantedStop() === this.stop;
    const inviting = this.stop === 0 && !this.pressed && this.invites > 0;
    const ready = this.shared.uReady.value as number[];
    return (
      this.life === 0 &&
      !inviting &&
      !this.flow &&
      this.arrived &&
      this.toned &&
      this.key.resting &&
      this.board.resting &&
      this.dawn.radius > 1e3 &&
      this.dawn.mix === (this.day ? 1 : 0) &&
      this.lamp === LAMP &&
      this.loaded.every((here, i) => !here || ready[i] === 1)
    );
  }
  /** the camera has reached the pose the scroll position asks for */
  private arrived = false;

  /** Where the key should be for the current scroll position. */
  private wantedStop() {
    const l = this.layoutNow;
    if (!l) return 0;
    return keyStop(l.marks, this.heading.follow(this.scrollY, l.height * 0.08));
  }

  /** From now on draws at exactly this many device pixels per CSS pixel. For stills and tests. */
  fixScale(ratio: number) {
    this.pace = new Pace(ratio, ratio);
    this.resize();
  }

  /** Moves the show forward without drawing, then draws once. For stills and tests. */
  advance(seconds: number) {
    this.pause();
    for (let t = 0; t < seconds; t += 1 / 60) this.update(1 / 60);
    this.render();
  }

  private update(dt: number) {
    const l = this.layoutNow;
    if (!l || !this.poses.length) return;
    const { still } = this.options;
    const { marks } = l;

    // which stop, and does the key need to move?
    const wanted = this.wantedStop();
    if (wanted !== this.stop) {
      if (still) this.settle(wanted);
      else {
        this.options.events.onLeave(wanted, this.keyOnScreen());
        this.stop = wanted;
        this.flow = null;
        this.key.goTo(SEATS[stops[wanted].id]);
      }
    }

    // idle motion fades a while after the last input
    this.idle += dt;
    this.life = this.idle < LIVELY ? Math.min(1, this.life + dt * 3) : Math.max(0, this.life - dt * 1.2);
    this.key.life = this.life;
    if (!still) this.board.traffic = this.life > 0.6 ? 1 : 0;

    // camera
    const { from, to, eased } = locate(marks, this.scrollY);
    const goal = still ? this.poses[this.stop] : mixPose(this.poses[from], this.poses[to], eased);
    if (!this.pose || still) this.pose = { ...goal };
    else this.pose = mixPose(this.pose, goal, 1 - Math.exp(-dt * 9));
    const sway = this.sway;
    sway.x += (sway.tx - sway.x) * (1 - Math.exp(-dt * 3));
    sway.y += (sway.ty - sway.y) * (1 - Math.exp(-dt * 3));
    this.arrived = samePose(this.pose, goal) && Math.abs(sway.tx - sway.x) + Math.abs(sway.ty - sway.y) < 0.004;

    // pictures come up on their pins once they have arrived
    const ready = this.shared.uReady.value as number[];
    this.loaded.forEach((here, i) => {
      if (here && ready[i] < 1) ready[i] = still ? 1 : Math.min(1, ready[i] + dt * 1.8);
    });

    // flows
    if (this.flow) {
      const f = this.flow;
      f.t += dt;
      while (f.beats.length && f.beats[0].at <= f.t) {
        const beat = f.beats.shift()!;
        beat.play?.(this.board);
        if (beat.step) this.options.events.onStep(beat.step);
      }
      if (!f.beats.length) this.flow = null;
    }

    // the opening key asks to be pressed
    if (!still && this.stop === 0 && !this.pressed && this.invites > 0 && !this.key.flying) {
      this.invite -= dt;
      if (this.invite <= 0) {
        this.invite = 3.2;
        this.invites--;
        const s = SEATS.top;
        this.board.ripple(s.x, s.z, { amp: 0.75, reach: 40, band: 11, light: 0.75, speed: 34 });
      }
    }

    // two half steps when frames are long keeps the springs crisp
    const parts = dt > 0.034 ? 2 : 1;
    for (let i = 0; i < parts; i++) {
      this.key.update(dt / parts, this.onKeyEvent);
      this.board.press(this.key.position.x, this.key.position.z, KEY_SIZE * 0.97, this.key.position.y - KEY_SIZE * 0.37);
      this.board.step(dt / parts);
    }

    this.lamp += (LAMP - this.lamp) * (1 - Math.exp(-dt * 3.4));
    if (Math.abs(LAMP - this.lamp) < 0.004) this.lamp = LAMP;
    if (this.dawn.radius < 1e3) {
      this.dawn.radius += dt * 92;
      if (this.dawn.radius > 230) this.dawn.radius = 1e4;
    }
    const day = this.day ? 1 : 0;
    this.dawn.mix += (day - this.dawn.mix) * (1 - Math.exp(-dt * 4.2));
    if (Math.abs(day - this.dawn.mix) < 0.004) this.dawn.mix = day;
    this.paint(from, to, still ? 0 : eased, dt);
  }

  /** Colours, haze and quiet areas for where we are between two stops. They ease over, since a link can jump far. */
  private paint(from: number, to: number, t: number, dt: number) {
    if (this.options.still) from = to = this.stop;
    const { look, lookWanted: want } = this;
    const a = moods[stops[from].id];
    const b = moods[stops[to].id];
    want[LOOK.near] = lerp(a.fog[0], b.fog[0], t);
    want[LOOK.far] = lerp(a.fog[1], b.fog[1], t);
    want[LOOK.calm] = lerp(a.calm, b.calm, t);
    const ta = tones[stops[from].id];
    const tb = tones[stops[to].id];
    for (let i = 0; i < ta.length; i++) want[LOOK.haze + i] = lerp(ta[i], tb[i], t);

    // between two layouts the quiet area fades out and in again; within one it glides
    const qa = this.quietFor(stops[from].id);
    const qb = this.quietFor(stops[to].id);
    const together = qa.side === qb.side;
    const q = together || t >= 0.5 ? qb : qa;
    const jump = this.options.still || !this.painted;
    const away = !jump && q.side !== this.quietSide && look[LOOK.amount] > 0.03;
    for (let i = 0; i < 6; i++) {
      const [now, there] = i < 4 ? [together ? lerp(qa.box[i], qb.box[i], t) : q.box[i], LOOK.box + i] : [q.soft[i - 4], LOOK.soft + i - 4];
      want[there] = away ? look[there] : now;
      if (!away && q.side !== this.quietSide) look[there] = now;
    }
    want[LOOK.amount] = away ? 0 : together ? lerp(qa.amount, qb.amount, t) : q.amount * Math.abs(1 - 2 * t);
    if (!away) this.quietSide = q.side;

    const k = jump ? 1 : 1 - Math.exp(-dt * 14);
    this.toned = !away;
    for (let i = 0; i < LOOK.count; i++) {
      const d = want[i] - look[i];
      if (jump || (d < 0.0003 && d > -0.0003)) look[i] = want[i];
      else {
        look[i] += d * k;
        this.toned = false;
      }
    }
    this.painted = true;

    const u = this.shared;
    const { dist } = this.pose!;
    (u.uFogRange.value as Vector2).set(dist * look[LOOK.near], dist * look[LOOK.far]);
    (u.uFog.value as Vector3[]).forEach((c, i) => c.fromArray(look, LOOK.haze + i * 3));
    u.uCalm.value = look[LOOK.calm];
    (u.uDawn.value as Vector4).z = this.dawn.radius;
    (u.uQuiet.value as Vector4).fromArray(look, LOOK.box);
    (u.uQuietSoft.value as Vector2).fromArray(look, LOOK.soft);
    u.uQuietAmount.value = look[LOOK.amount];

    const { css } = this;
    const { mix } = this.dawn;
    const style = (at: number) => `#${css.setRGB(lerp(look[at], look[at + 3], mix), lerp(look[at + 1], look[at + 4], mix), lerp(look[at + 2], look[at + 5], mix)).getHexString()}`;
    const skyCss = style(LOOK.sky);
    const hazeCss = style(LOOK.haze);
    const horizon = Math.round(clamp(((1 - horizonOf(this.pose!)) / 2) * 100, -40, 100) * 5) / 5;
    const key = skyCss + hazeCss + horizon;
    if (key !== this.lastSky) {
      this.lastSky = key;
      this.options.events.onSky(skyCss, hazeCss, horizon);
    }
  }
  /** colours and quiet areas are where they should be */
  private toned = false;

  /** The part of the screen a stop's text needs: a box in clip space, open to the nearest screen edges. */
  private quietFor(id: StopId): { side: string; box: [number, number, number, number]; soft: [number, number]; amount: number } {
    const l = this.layoutNow!;
    const { text } = stops[stopIndex(id)];
    const t = l.texts[id];
    if (!t) return { side: "none", box: [-9, -9, -9, 9], soft: [0.4, 0.4], amount: 0 };
    const x0 = t.x * 2 - 1;
    const x1 = (t.x + t.w) * 2 - 1;
    const y1 = 1 - t.y * 2;
    const across = t.w > 0.7;
    // a paragraph in the corner of an open scene, or along its whole foot
    if (text === "none") {
      if (across) {
        const upright = l.width < l.height;
        const top = upright ? y1 + (id === "contact" ? 0.05 : -0.02) : y1 - 0.08;
        return { side: id, box: [-9, -9, 9, top], soft: [0.4, upright ? 0.24 : 0.42], amount: upright ? 0.94 : 0.9 };
      }
      return { side: id, box: [-9, -9, x1 - 0.12, y1 - 0.02], soft: [0.55, 0.34], amount: 0.8 };
    }
    if (across) return { side: "below", box: [-9, -9, 9, y1 - 0.02], soft: [0.4, 0.17], amount: 0.94 };
    if (text === "left") return { side: "left", box: [-9, -9, x1 - 0.24, 9], soft: [0.44, 0.4], amount: 0.9 };
    return { side: "right", box: [x0 + 0.24, -9, 9, 9], soft: [0.44, 0.4], amount: 0.9 };
  }

  private render() {
    const l = this.layoutNow;
    if (!l || !this.pose || this.lost) return;
    const p = { ...this.pose };
    if (!this.options.still) {
      p.az += this.sway.x * 0.035;
      p.el += -this.sway.y * 0.018;
    }
    const cam = this.camera;
    const eye = eyeOf(p);
    cam.position.set(...eye);
    cam.lookAt(p.tx, p.ty, p.tz);
    cam.fov = (p.fov * 180) / Math.PI;
    cam.updateProjectionMatrix();
    // lens shift: slides the picture so the subject sits in its frame on the page
    cam.projectionMatrix.elements[8] -= p.ox;
    cam.projectionMatrix.elements[9] -= p.oy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();

    const { mesh } = this.cap;
    mesh.position.copy(this.key.position);
    mesh.quaternion.copy(this.key.rotation);
    mesh.scale.copy(this.key.scale).multiplyScalar(KEY_SIZE);
    (this.shared.uKey.value as Vector4).set(mesh.position.x, mesh.position.y, mesh.position.z, KEY_SIZE);
    this.shared.uKeyLight.value = this.lamp;
    this.shared.uKeyFloor.value = this.key.seat.floor;

    this.pins.upload(this.renderer);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.pins.cull(this.vp, (l.height * this.renderer.getPixelRatio()) / 2 / Math.tan(p.fov / 2));
    this.renderer.render(this.scene, cam);

    const at = project(p, l.width / l.height, [mesh.position.x, mesh.position.y, mesh.position.z]);
    const size = ((KEY_SIZE * 2.15) / (at.depth * Math.tan(p.fov / 2))) * l.height * 0.5;
    this.options.events.onKey({ x: ((at.x + 1) / 2) * l.width, y: ((1 - at.y) / 2) * l.height, size, shown: !this.key.flying && at.depth > 0 });
  }

  /* ---------- losing the graphics chip, and leaving ---------- */

  private onLost = (e: Event) => {
    e.preventDefault(); // asks the browser to hand the context back when it can
    this.lost = true;
    this.pause();
    this.waitForContext();
  };

  /** Phones drop graphics contexts to save memory, mostly in the background, and usually return them. */
  private waitForContext() {
    window.clearTimeout(this.patience);
    this.patience = window.setTimeout(() => {
      if (document.hidden) this.waitForContext();
      else this.options.events.onGone();
    }, 3000);
  }
  private patience = 0;

  private onRestored = () => {
    window.clearTimeout(this.patience);
    this.lost = false;
    this.board.changed = this.board.tintChanged = true;
    this.resume();
  };

  dispose() {
    window.clearTimeout(this.patience);
    this.pause();
    this.lost = true;
    const { canvas } = this.options;
    canvas.removeEventListener("webglcontextlost", this.onLost);
    canvas.removeEventListener("webglcontextrestored", this.onRestored);
    for (const t of this.shared.uPicture.value as Texture[]) t.dispose();
    this.pins.dispose();
    this.cap.dispose();
    this.renderer.dispose();
  }
}
