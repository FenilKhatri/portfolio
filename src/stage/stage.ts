import { Color, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, PerspectiveCamera, Scene, Texture, Vector2, Vector3, Vector4, WebGLRenderer } from "three";
import type { ColorSpace, IUniform } from "three";
import { Board } from "./board.ts";
import type { Formation } from "./board.ts";
import { eyeOf, fitPose, horizonOf, horizonPose, mixPose, project, rad, under } from "./camera.ts";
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
import { Pins } from "./pins.ts";
import { stopIndex, stops } from "./score.ts";
import type { StopId } from "./score.ts";
import { Heading, keyStop, locate } from "./timeline.ts";
import type { Mark } from "./timeline.ts";

export type Tier = "high" | "lite";

/** Rendering levels, best first. The stage steps down when frames take too long. */
const LEVELS: Record<Tier, { dpr: number; shadows: number }[]> = {
  high: [
    { dpr: 1.75, shadows: 14 },
    { dpr: 1.3, shadows: 10 },
    { dpr: 1, shadows: 6 },
    { dpr: 0.8, shadows: 0 },
  ],
  lite: [
    { dpr: 1.6, shadows: 6 },
    { dpr: 1.25, shadows: 4 },
    { dpr: 1, shadows: 0 },
    { dpr: 0.75, shadows: 0 },
  ],
};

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
  /** the browser took the graphics away and did not give them back */
  onGone: () => void;
};

export type StageOptions = {
  canvas: HTMLCanvasElement;
  tier: Tier;
  /** which of the tier's levels to start at, 0 being the best */
  level: number;
  /** the visitor asked for less motion */
  still: boolean;
  /** CSS family for the lettering on the key */
  font: string;
  pictures: { portrait: string; depth: string; travelbharat: string; eldernest: string; freshmart: string };
  events: StageEvents;
};

const SLOTS = { travelbharat: 1, eldernest: 2, freshmart: 3, about: 4 } as const;

const lin = (hex: string, k = 1) => {
  const c = new Color().setStyle(hex);
  return new Vector3(c.r * k, c.g * k, c.b * k);
};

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
  private lamp = 0.8;
  private invite = 2.6;
  private pressed = false;
  private sway = { x: 0, y: 0, tx: 0, ty: 0 };
  private pointerWasNear = false;
  private lastSky = "";
  private frame = 0;
  private last = 0;
  private level: number;
  private slow = { sum: 0, count: 0, settle: 40, best: Infinity, since: 0, done: false };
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
    this.level = Math.min(options.level, LEVELS[tier].length - 1);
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
      uViewport: { value: new Vector2(1, 1) },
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
    this.board.quiet = options.still;
    this.pins = new Pins(this.grid, this.shared, { round: tier === "high" ? 2 : 1, shadowSteps: LEVELS[tier][this.level].shadows });
    this.cap = createKeycap(this.shared, options.font);
    this.key = new KeyMotion(SEATS.top);
    this.key.still = options.still;
    this.scene.add(this.pins.group, this.cap.mesh);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  /* ---------- setting up ---------- */

  /** Compiles shaders off the main thread where the browser can, then opens the show. */
  async start(startAt: number) {
    this.scrollY = startAt;
    this.setLabel(stops[0].label);
    if (this.renderer.extensions.has("KHR_parallel_shader_compile")) await this.renderer.compileAsync(this.scene, this.camera);
    else this.renderer.compile(this.scene, this.camera);
    if (this.lost) return;
    this.stop = this.wantedStop();
    this.setLabel(stops[this.stop].label);
    const here = SEATS[stops[this.stop].id];
    if (this.options.still) {
      this.settle(this.stop);
    } else {
      this.key.seat = here;
      this.key.drop(46);
    }
    this.last = performance.now();
    this.resume();
    void this.loadPictures();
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
        this.stale = 3;
      })
      .catch(() => undefined);
    // the one the visitor will meet first comes first
    const away = (id: StopId) => Math.abs(stopIndex(id) - this.stop);
    for (const [id, url] of [...slots].sort((a, b) => away(a[0]) - away(b[0]))) {
      try {
        const blob = await (await fetch(url)).blob();
        const img = await createImageBitmap(blob);
        if (this.lost || !this.renderer) return;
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
        this.stale = 3;
      } catch {
        // the board shows that slab blank; the page still has the picture's text and links
      }
    }
    await depth;
  }

  layout(next: Layout) {
    this.stale = 3;
    const resized = !this.layoutNow || this.layoutNow.width !== next.width || this.layoutNow.height !== next.height;
    this.layoutNow = next;
    if (resized) {
      this.camera.aspect = next.width / next.height;
      this.applyLevel();
    }
    const aspect = next.width / next.height;
    this.poses = next.marks.map((m) => this.poseFor(m.id, next, aspect));
    if (!this.pose && this.poses.length) this.pose = { ...this.poses[0] };
    const s = shapes.screenRect(this.grid);
    const p = shapes.portraitRect(this.grid);
    const frames = this.shared.uFrame.value as Vector4[];
    for (let i = 0; i < 3; i++) frames[i].set(s[0], s[1], 1 / s[2], 1 / s[3]);
    frames[3].set(p[0], p[1], 1 / p[2], 1 / p[3]);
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
    this.stale = 3;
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
    if (this.options.still) this.strike(true);
    else this.key.press(true);
  }

  release() {
    if (!this.options.still) this.key.press(false);
  }

  tap() {
    if (this.options.still) this.strike(true);
    else this.key.tap();
  }

  /** The visitor's pointer over the key: it leans toward it. */
  attend(x: number, y: number) {
    this.key.attention.x = x;
    this.key.attention.y = y;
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
          this.stale = 3;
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
    this.stale = 3;
    const { x, z } = (from && this.boardAt(from.x, from.y)) ?? this.key.position;
    const d = this.shared.uDawn.value as Vector4;
    d.set(x, z, this.options.still ? 1e4 : 0, on ? 1 : 0);
    this.dawn.radius = d.z;
    if (this.options.still) this.dawn.mix = on ? 1 : 0;
  }

  /* ---------- input ---------- */

  scroll(y: number) {
    this.scrollY = y;
  }

  /** Pointer in clip space; touch screens only call this for taps. */
  point(x: number, y: number, strength = 1) {
    const hit = this.boardAt(x, y);
    this.sway.tx = x;
    this.sway.ty = y;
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
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  private tick = (now: number) => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);
    const gap = now - this.last;
    this.last = now;
    if (this.options.still) {
      if (this.stale <= 0 && this.wantedStop() === this.stop) return;
      this.stale--;
    }
    this.watch(gap);
    this.update(Math.min(gap / 1000, 0.05));
    this.render();
  };

  /** Where the key should be for the current scroll position. */
  private wantedStop() {
    const l = this.layoutNow;
    if (!l) return 0;
    return keyStop(l.marks, this.heading.follow(this.scrollY, l.height * 0.08));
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

    // camera
    const { from, to, eased } = locate(marks, this.scrollY);
    const goal = still ? this.poses[this.stop] : mixPose(this.poses[from], this.poses[to], eased);
    if (!this.pose || still) this.pose = { ...goal };
    else this.pose = mixPose(this.pose, goal, 1 - Math.exp(-dt * 9));
    this.sway.x += (this.sway.tx - this.sway.x) * (1 - Math.exp(-dt * 3));
    this.sway.y += (this.sway.ty - this.sway.y) * (1 - Math.exp(-dt * 3));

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

    // the opening key keeps asking to be pressed, until it is
    if (!still && this.stop === 0 && !this.pressed && !this.key.flying) {
      this.invite -= dt;
      if (this.invite <= 0) {
        this.invite = 3.6;
        const s = SEATS.top;
        this.board.ripple(s.x, s.z, { amp: 0.75, reach: 40, band: 11, light: 0.75, speed: 34 });
      }
    }

    // two half steps when frames are long keeps the springs crisp
    const parts = dt > 0.024 ? 2 : 1;
    for (let i = 0; i < parts; i++) {
      this.key.update(dt / parts, this.onKeyEvent);
      this.board.press(this.key.position.x, this.key.position.z, KEY_SIZE * 0.97, this.key.position.y - KEY_SIZE * 0.37);
      this.board.step(dt / parts);
    }

    this.lamp += (0.8 - this.lamp) * (1 - Math.exp(-dt * 3.4));
    if (this.dawn.radius < 1e3) {
      this.dawn.radius += dt * 74;
      if (this.dawn.radius > 230) this.dawn.radius = 1e4;
    }
    this.dawn.mix += ((this.day ? 1 : 0) - this.dawn.mix) * (1 - Math.exp(-dt * 4.2));
    this.paint(from, to, still ? 0 : eased);
  }

  /** Colours, haze and quiet areas for where we are between two stops. */
  private paint(from: number, to: number, t: number) {
    const u = this.shared;
    if (this.options.still) from = to = this.stop;
    const a = moods[stops[from].id];
    const b = moods[stops[to].id];
    const dist = this.pose!.dist;
    (u.uFogRange.value as Vector2).set(dist * lerp(a.fog[0], b.fog[0], t), dist * lerp(a.fog[1], b.fog[1], t));
    const haze = [0, 1].map((i) => new Color().setStyle(a.haze[i]).lerp(new Color().setStyle(b.haze[i]), t));
    const sky = [0, 1].map((i) => new Color().setStyle(a.sky[i]).lerp(new Color().setStyle(b.sky[i]), t));
    const fog = u.uFog.value as Vector3[];
    haze.forEach((c, i) => fog[i].set(c.r, c.g, c.b));
    u.uCalm.value = lerp(a.calm, b.calm, t);
    (u.uDawn.value as Vector4).z = this.dawn.radius;

    // between two layouts the quiet area fades out and in again; within one it glides
    const qa = this.quietFor(stops[from].id);
    const qb = this.quietFor(stops[to].id);
    const together = qa.side === qb.side;
    const q = together || t >= 0.5 ? qb : qa;
    const blend = (i: number) => (together ? lerp(qa.box[i], qb.box[i], t) : q.box[i]);
    (u.uQuiet.value as Vector4).set(blend(0), blend(1), blend(2), blend(3));
    (u.uQuietSoft.value as Vector2).set(q.soft[0], q.soft[1]);
    u.uQuietAmount.value = together ? lerp(qa.amount, qb.amount, t) : q.amount * Math.abs(1 - 2 * t);

    const mix = this.dawn.mix;
    const skyCss = `#${sky[0].clone().lerp(sky[1], mix).getHexString()}`;
    const hazeCss = `#${haze[0].clone().lerp(haze[1], mix).getHexString()}`;
    const horizon = Math.round(clamp(((1 - horizonOf(this.pose!)) / 2) * 100, -40, 100) * 5) / 5;
    const key = skyCss + hazeCss + horizon;
    if (key !== this.lastSky) {
      this.lastSky = key;
      this.options.events.onSky(skyCss, hazeCss, horizon);
    }
  }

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

    this.pins.upload(this.board.write(this.pins.state, this.pins.tint));
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.pins.cull(this.vp, cam.position);
    this.renderer.render(this.scene, cam);

    const at = project(p, l.width / l.height, [mesh.position.x, mesh.position.y, mesh.position.z]);
    const size = ((KEY_SIZE * 2.15) / (at.depth * Math.tan(p.fov / 2))) * l.height * 0.5;
    this.options.events.onKey({ x: ((at.x + 1) / 2) * l.width, y: ((1 - at.y) / 2) * l.height, size, shown: !this.key.flying && at.depth > 0 });
  }

  /* ---------- keeping it smooth ---------- */

  private applyLevel() {
    const l = this.layoutNow;
    if (!l) return;
    const { dpr } = LEVELS[this.options.tier][this.level];
    const ratio = Math.min(window.devicePixelRatio || 1, dpr);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(l.width, l.height, false);
    (this.shared.uViewport.value as Vector2).set(Math.floor(l.width * ratio), Math.floor(l.height * ratio));
  }

  private setLevel(level: number) {
    const levels = LEVELS[this.options.tier];
    if (levels[level].shadows !== levels[this.level].shadows) this.pins.setShadows(levels[level].shadows);
    this.level = level;
    this.slow.settle = 24;
    this.applyLevel();
  }

  /** Turns quality down while frames take too long, unless that turns out not to help. */
  private watch(gap: number) {
    const s = this.slow;
    if (s.done || gap > 250 || s.settle-- > 0) return; // a tab switch, or the page still warming up
    s.sum += gap;
    if (++s.count < 36) return;
    const average = s.sum / s.count;
    s.sum = s.count = 0;
    if (average <= 23) return;
    if (average < s.best * 0.9) {
      s.best = average;
      s.since = this.level;
    } else if (this.level - s.since >= 2) {
      // two steps down and no faster: the browser holds frames back, e.g. to save battery, so keep the good picture
      s.done = true;
      this.setLevel(s.since);
      return;
    }
    if (this.level < LEVELS[this.options.tier].length - 1) this.setLevel(this.level + 1);
  }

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
    this.stale = 3;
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
