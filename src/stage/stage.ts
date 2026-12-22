import { Color, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoColorSpace, PerspectiveCamera, Scene, Texture, Vector2, Vector3, Vector4, WebGLRenderer } from "three";
import type { ColorSpace, IUniform } from "three";
import { Board } from "./board.ts";
import type { Formation } from "./board.ts";
import { Cable } from "./cable.ts";
import { eyeOf, horizonOf, mixPose, project, samePose } from "./camera.ts";
import type { Pose } from "./camera.ts";
import { flowFor, PLINTHS } from "./flows.ts";
import type { Beat } from "./flows.ts";
import * as shapes from "./formations.ts";
import { makeGrid } from "./grid.ts";
import type { Grid } from "./grid.ts";
import { createKeycap } from "./keycap.ts";
import type { Keycap } from "./keycap.ts";
import { Look } from "./look.ts";
import { KEY_SIZE, KeyMotion } from "./motion.ts";
import { clamp } from "./noise.ts";
import { Opening } from "./opening.ts";
import type { Shot } from "./opening.ts";
import { Pace } from "./pace.ts";
import { Picture } from "./picture.ts";
import { Pins } from "./pins.ts";
import { layRoute, lightAt } from "./routes.ts";
import type { Route } from "./routes.ts";
import { stopIndex, stops } from "./score.ts";
import type { StopId } from "./score.ts";
import { Heading, keyStop, locate } from "./timeline.ts";
import { poseFor, SEATS } from "./views.ts";
import type { Layout } from "./views.ts";

export type Tier = "high" | "lite";

/** The sharpest picture worth drawing, in device pixels per CSS pixel, and how many pixels in all. */
const SHARPEST: Record<Tier, { ratio: number; pixels: number }> = {
  high: { ratio: 2, pixels: 6e6 },
  lite: { ratio: 3, pixels: 4.2e6 },
};
/** While everything moves it may be coarser, down to this ratio. Phone screens are finer, so they need more. */
const MOVING: Record<Tier, number> = { high: 1, lite: 1.6 };
/** From this many device pixels per CSS pixel on, edges need no smoothing while they move. */
const DENSE = 1.75;
/** A machine that needs longer than this for a frame drawn that coarsely, in ms, will never move smoothly. */
const HOPELESS = 40;
/** Screens faster than about 100 Hz get every second picture, unless a frame costs the graphics chip and the script less than this, in ms. */
const SWIFT = 2.5;
/** Seconds without input after which idle motion fades and the picture comes to rest. */
const LIVELY: Record<Tier, number> = { high: 1.8, lite: 0.9 };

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
  /** the opening has come out on the first screen: the page may appear */
  onReveal: () => void;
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

/** Resolves when the browser has a moment to spare. */
const spare = () => new Promise<void>((done) => (window.requestIdleCallback ? window.requestIdleCallback(() => done(), { timeout: 1500 }) : window.setTimeout(done, 80)));

/** Runs the board, the key, the cable and the camera, and keeps them in step with the page's scroll. */
export class Stage {
  readonly grid: Grid;
  private readonly options: StageOptions;
  private readonly renderer: WebGLRenderer;
  private readonly picture: Picture;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 4, 700);
  private readonly board: Board;
  private readonly pins: Pins;
  private readonly cap: Keycap;
  private readonly key: KeyMotion;
  private readonly cable: Cable;
  private readonly look = new Look();
  private readonly shared: Record<string, IUniform>;
  private readonly shapesMade = new Map<StopId, { formation: Formation; route: Route }>();
  private depthMap: { w: number; h: number; data: Uint8Array } | null = null;

  private layoutNow: Layout | null = null;
  private poses: Pose[] = [];
  private pose: Pose | null = null;
  private scrollY = 0;
  private stop = 0;
  /** the stop the key came from */
  private cameFrom = 0;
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
  private frame = 0;
  private last = 0;
  private pace = new Pace(1);
  /** true until the first frame after a rest, whose distance to the frame before says nothing */
  private woken = true;
  /** the resting picture is being refined */
  private developing = false;
  private running = false;
  private lost = false;
  private opening: Opening | null = null;
  private shot: Shot | null = null;
  private readonly vp = new Matrix4();
  private readonly tie = new Vector3();
  private readonly down = new Vector3();
  /** with less motion there is nothing to animate, so frames are drawn only when something changed */
  private stale = 3;
  /** which pictures have arrived; until then their pins stand there bare */
  private readonly loaded = [false, false, false, false];

  constructor(options: StageOptions) {
    this.options = options;
    const { canvas, tier } = options;
    // the scene is drawn offscreen (see Picture), so the canvas itself needs no depth and no smoothing
    this.renderer = new WebGLRenderer({ canvas, antialias: false, depth: false, alpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    this.renderer.setClearColor(0x000000, 0);
    // the shaders write finished screen colours themselves
    this.renderer.outputColorSpace = "srgb-linear" as ColorSpace;
    this.picture = new Picture(this.renderer, (window.devicePixelRatio || 1) < DENSE ? 4 : 0);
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
    this.cable = new Cable(this.shared, { cord: { value: [lin("#99a2ff", 0.62), lin("#2f3a92", 1)] }, current: { value: [lin("#ff9a63", 1.5), lin("#ff6d2e", 1.3)] } }, tier === "high");
    this.scene.add(this.cable.group, this.pins.group, this.cap.mesh);
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  /* ---------- setting up ---------- */

  /**
   * Compiles shaders off the main thread where the browser can, then opens the show.
   * Returns false, with nothing shown yet, if this machine is too slow for it. The film plays first if
   * it is still wanted by then.
   */
  async start(startAt: number, wantsOpening: () => boolean): Promise<boolean> {
    this.scrollY = startAt;
    this.setLabel(stops[0].label);
    const { maps } = this.pins;
    if (this.renderer.extensions.has("KHR_parallel_shader_compile")) {
      await Promise.all([this.renderer.compileAsync(this.scene, this.camera), this.renderer.compileAsync(maps.scene, maps.camera)]);
    } else {
      this.renderer.compile(this.scene, this.camera);
      this.renderer.compile(maps.scene, maps.camera);
    }
    this.picture.compile();
    if (this.lost) return false;
    // a busy scene, drawn before anyone is watching
    const ms = this.measure(this.poses[Math.min(stopIndex("travelbharat"), this.poses.length - 1)]);
    if (ms * this.least ** 2 > HOPELESS) return false;
    this.pace.start(ms);
    this.stop = this.cameFrom = this.wantedStop();
    this.setLabel(stops[this.stop].label);
    const here = SEATS[stops[this.stop].id];
    if (this.options.still) {
      this.settle(this.stop);
    } else if (wantsOpening() && this.stop === 0) {
      const l = this.layoutNow!;
      const at = { x: here.x, y: here.floor + here.hover, z: here.z };
      this.key.goTo(here, true);
      this.opening = new Opening(this.grid, this.board, this.options.font, l.width / l.height, () => this.poses[0], at);
      this.picture.film = { rush: new Vector3(0.5, 0.5, 0), veil: new Vector4(1, 0.7, 0.49, 0), grain: 1 };
    } else {
      this.cable.lay(this.routeFor(stops[this.stop].id), true);
      this.key.seat = here;
      this.key.drop(46);
    }
    this.resume();
    void this.loadPictures().then(() => this.prepare());
    return true;
  }

  /** Draws the same frame a few times in full and waits for each, to learn what one takes in ms. */
  private measure(pose: Pose): number {
    const l = this.layoutNow!;
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    this.pose = { ...pose };
    let ms = Infinity;
    const begun = performance.now();
    // the first ones are slower: the chip is still waking up
    for (let i = 0; i < 6 && (i < 2 || performance.now() - begun < 160); i++) {
      const t = performance.now();
      this.board.changed = true;
      this.render();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      if (i > 0) ms = Math.min(ms, performance.now() - t);
    }
    this.pose = null;
    this.cost = ms / (l.width * l.height * this.picture.ratio ** 2);
    return ms;
  }
  /** milliseconds per device pixel, once measured */
  private cost = 0;

  /** The coarsest share a moving picture may have. */
  private get least() {
    const { ratio } = this.picture;
    return Math.min(MOVING[this.options.tier], ratio * 0.8) / ratio;
  }

  /** Fits the drawing to the window: as sharp as the screen, within reason. */
  private fit() {
    const l = this.layoutNow!;
    const { ratio, pixels } = SHARPEST[this.options.tier];
    const area = l.width * l.height;
    this.picture.resize(l.width, l.height, Math.min(window.devicePixelRatio || 1, ratio, Math.sqrt(pixels / area)));
    this.pace = new Pace(this.least);
    if (this.cost) this.pace.start(this.cost * area * this.picture.ratio ** 2);
  }

  /** Makes everything the later stops need while there is time, so that arriving at one never has to wait for it. */
  private async prepare() {
    const texts = [...stops.map((s) => s.label), "Lights\non", "Lights\noff"];
    const jobs = [...texts.map((text) => () => this.cap.prepare(text, this.renderer)), ...stops.map(({ id }) => () => void this.shapeFor(id))];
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
      this.fit();
    }
    this.poses = next.marks.map((m) => poseFor(m.id, next, this.grid, (id) => this.shapeFor(id).formation.height));
    if (!this.pose && this.poses.length) this.pose = { ...this.poses[0] };
    const s = shapes.screenRect(this.grid);
    const p = shapes.portraitRect(this.grid);
    const frames = this.shared.uFrame.value as Vector4[];
    for (let i = 0; i < 3; i++) frames[i].set(s[0], s[1], 1 / s[2], 1 / s[3]);
    frames[3].set(p[0], p[1], 1 / p[2], 1 / p[3]);
    this.stir();
  }

  /* ---------- formations ---------- */

  /** A stop's landscape and the cable's way through it. */
  private shapeFor(id: StopId): { formation: Formation; route: Route } {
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
    const shape = { formation: f, route: layRoute(id, s, g, f) };
    this.shapesMade.set(id, shape);
    return shape;
  }

  private routeFor = (id: StopId) => this.shapeFor(id).route;

  private depthAt = (u: number, v: number) => {
    const d = this.depthMap;
    if (!d) return 0;
    const x = clamp(Math.floor(u * d.w), 0, d.w - 1);
    const y = clamp(Math.floor(v * d.h), 0, d.h - 1);
    return d.data[y * d.w + x] / 255;
  };

  private reform(instant = this.options.still) {
    const { id } = stops[this.stop];
    const s = SEATS[id];
    const { formation, route } = this.shapeFor(id);
    this.board.form(formation, s.x, s.z, { instant });
    this.cable.lay(route, instant);
  }

  /** Puts everything at a stop at once, without the journey. */
  private settle(index: number) {
    this.stir();
    this.stop = this.cameFrom = index;
    this.key.goTo(SEATS[stops[index].id], true);
    this.setLabel(stops[index].label);
    this.reform(true);
    this.cable.set(this.routeFor(stops[index].id).light.rest);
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
    const { id } = stops[this.stop];
    if (!still) this.lamp = 2.4;
    if (byVisitor && id === "top") {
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
    if (!still) {
      this.board.ripple(x, z, byVisitor ? { amp: 2.8, reach: 62, light: 1.1 } : { amp: 2.1, reach: 44 });
      if (byVisitor) this.cable.pulse();
    }
    if (!byVisitor) {
      this.reform();
      const { light } = this.routeFor(id);
      this.cable.set(this.stop >= this.cameFrom ? light.come : light.back);
      this.cameFrom = this.stop;
      this.arrive();
      // the end of the line: every row lights up
      if (id === "contact" && !still) this.board.ripple(x, z, { amp: 1.1, reach: 90, speed: 40, band: 16, light: 1.5 });
    }
    this.options.events.onStrike(this.keyOnScreen(), byVisitor);
    this.runFlow();
  }

  private runFlow() {
    const id = stops[this.stop].id;
    const beats = flowFor(id, this.grid, shapes.screenRect(this.grid));
    if (!beats.length) {
      this.flow = null;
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

  /* ---------- the opening ---------- */

  get playing() {
    return this.opening !== null;
  }

  /** Cuts the opening short. */
  skip() {
    this.opening?.skip();
  }

  /** The countdown is on: neither key nor cable are there yet. */
  private get leading() {
    return this.opening !== null && !this.opening.cut;
  }

  private playOpening(dt: number) {
    const { shot, cues } = this.opening!.update(dt);
    this.shot = shot;
    const film = this.picture.film!;
    film.veil.w = shot.veil;
    film.rush.z = shot.rush;
    film.grain = shot.grain;
    this.look.dark = shot.dark;
    this.pose = shot.pose;
    for (const cue of cues) {
      if (cue === "cut") {
        this.reform(true);
        this.cable.set(0);
        this.lamp = 2.4;
      }
      if (cue === "reveal") this.options.events.onReveal();
      if (cue === "land") {
        // the key pushes itself in once, and the wave brings the page up
        this.landing = true;
        this.key.tap();
      }
      if (cue === "end") this.endOpening();
    }
  }

  private endOpening() {
    this.opening = this.shot = null;
    this.picture.film = null;
    this.look.dark = 0;
    this.stir();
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
    if (this.opening) return;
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
    if (this.options.still || this.opening) return;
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
    this.running = this.developing = false;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  /** Something happened: start drawing again if the stage was at rest, and be lively for a while. */
  private stir() {
    this.idle = 0;
    this.stale = 3;
    this.picture.disturb();
    if (!this.running || (this.frame && !this.developing)) return;
    cancelAnimationFrame(this.frame);
    this.developing = false;
    this.woken = true;
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (now: number) => {
    this.frame = 0;
    if (!this.running) return;
    const gap = now - this.last;
    const { moving } = this;
    if (!this.woken && gap < (!moving && this.pace.halved ? 26 : this.swift ? 0 : 9.5)) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.last = now;
    if (!this.woken) {
      if (moving) this.pace.moved(gap);
      else this.pace.rested(gap);
      if (this.pace.hopeless) return this.options.events.onGone();
    }
    const begun = performance.now();
    this.update(this.woken ? 1 / 60 : Math.min(gap / 1000, 0.05));
    this.woken = false;
    // a moving picture hides what it lacks; one that stands gets every pixel the screen has
    const share = moving ? this.pace.share : 1;
    this.picture.share = Math.min(share, this.picture.share + 0.1);
    this.render();
    this.work += (performance.now() - begun - this.work) * 0.05;
    if (!this.atRest()) this.frame = requestAnimationFrame(this.tick);
    else {
      this.developing = true;
      this.frame = requestAnimationFrame(this.develop);
    }
  };

  /** At rest there is time to smooth every edge; see Picture. */
  private develop = () => {
    this.frame = 0;
    if (!this.running) return;
    if (this.picture.refine(this.scene, this.camera)) this.developing = false;
    else this.frame = requestAnimationFrame(this.develop);
  };

  /** script time per frame in ms, smoothed */
  private work = SWIFT;

  private get swift() {
    const l = this.layoutNow;
    const { ratio, share } = this.picture;
    return this.options.tier === "high" && !!l && this.work < SWIFT && this.cost > 0 && this.cost * l.width * l.height * (ratio * share) ** 2 < SWIFT;
  }

  /** The whole picture moves, not just something small in it. */
  private get moving() {
    return this.opening !== null || !this.arrived || this.key.flying || this.board.waving;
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
      this.look.settled &&
      this.key.resting &&
      this.cable.resting &&
      this.board.resting &&
      this.dawn.radius > 1e3 &&
      this.dawn.mix === (this.day ? 1 : 0) &&
      this.lamp === LAMP &&
      this.picture.share === 1 &&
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
    const l = this.layoutNow!;
    this.picture.resize(l.width, l.height, ratio);
    this.pace = new Pace(1);
  }

  /** Moves the show forward without drawing, then draws once, as finely as it can. For stills and tests. */
  advance(seconds: number, refined = false) {
    this.pause();
    for (let t = 0; t < seconds; t += 1 / 60) this.update(1 / 60);
    this.picture.share = 1;
    this.render();
    while (refined && !this.picture.refine(this.scene, this.camera));
  }

  private update(dt: number) {
    const l = this.layoutNow;
    if (!l || !this.poses.length) return;
    const { still } = this.options;
    const { marks } = l;

    // which stop, and does the key need to move?
    const wanted = this.wantedStop();
    if (wanted !== this.stop && !this.opening) {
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
    this.life = this.idle < LIVELY[this.options.tier] ? Math.min(1, this.life + dt * 3) : Math.max(0, this.life - dt * 1.2);
    this.key.life = this.life;
    if (!still) this.board.traffic = this.life > 0.6 ? 1 : 0;

    // camera
    const { from, to, raw, eased } = locate(marks, this.scrollY);
    const goal = still ? this.poses[this.stop] : mixPose(this.poses[from], this.poses[to], eased);
    if (this.opening) this.playOpening(dt);
    else if (!this.pose || still) this.pose = { ...goal };
    else this.pose = mixPose(this.pose, goal, 1 - Math.exp(-dt * 9));
    const sway = this.sway;
    sway.x += (sway.tx - sway.x) * (1 - Math.exp(-dt * 3));
    sway.y += (sway.ty - sway.y) * (1 - Math.exp(-dt * 3));
    this.arrived = !this.opening && samePose(this.pose!, goal) && Math.abs(sway.tx - sway.x) + Math.abs(sway.ty - sway.y) < 0.004;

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
    if (!still && !this.opening && this.stop === 0 && !this.pressed && this.invites > 0 && !this.key.flying) {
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
    const here = still ? this.stop : this.cameFrom;
    const light = lightAt(this.routeFor(stops[here].id), still ? 0 : clamp(from + raw - here, -1, 1), this.heading.way);
    for (let i = 0; i < parts; i++) {
      this.key.update(dt / parts, this.onKeyEvent);
      const { position, rotation } = this.key;
      this.board.press(position.x, position.z, this.leading ? 0 : KEY_SIZE * 0.97, position.y - KEY_SIZE * 0.37);
      this.board.step(dt / parts);
      this.tie.set(0, -KEY_SIZE * 0.3, 0).applyQuaternion(rotation).add(position);
      this.down.set(0, -1, 0).applyQuaternion(rotation);
      this.cable.update(dt / parts, this.tie, this.down, this.key.flying, light, this.life, this.board, still);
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

    // colours, haze and quiet areas
    const [a, b] = still ? [this.stop, this.stop] : [from, to];
    this.look.update(l, stops[a].id, stops[b].id, still ? 0 : eased, dt, still);
  }

  /** Shows the page the sky that goes with the scene. */
  private dress() {
    const { top, haze } = this.look.sky(this.dawn.mix);
    const horizon = Math.round(clamp(((1 - horizonOf(this.pose!)) / 2) * 100, -40, 100) * 5) / 5;
    const key = top + haze + horizon;
    if (key === this.lastSky) return;
    this.lastSky = key;
    this.options.events.onSky(top, haze, horizon);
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
    cam.position.set(...eyeOf(p));
    cam.lookAt(p.tx, p.ty, p.tz);
    cam.fov = (p.fov * 180) / Math.PI;
    cam.near = this.shot?.near ?? 4;
    cam.updateProjectionMatrix();
    // lens shift: slides the picture so the subject sits in its frame on the page
    cam.projectionMatrix.elements[8] -= p.ox;
    cam.projectionMatrix.elements[9] -= p.oy;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();

    const { mesh } = this.cap;
    mesh.visible = this.cable.group.visible = !this.leading;
    mesh.position.copy(this.key.position);
    mesh.quaternion.copy(this.key.rotation);
    mesh.scale.copy(this.key.scale).multiplyScalar(KEY_SIZE);
    const u = this.shared;
    (u.uKey.value as Vector4).set(mesh.position.x, this.leading ? 1e3 : mesh.position.y, mesh.position.z, KEY_SIZE);
    u.uKeyLight.value = this.lamp;
    u.uKeyFloor.value = this.key.seat.floor;
    (u.uDawn.value as Vector4).z = this.dawn.radius;
    this.look.apply(u, p.dist);

    this.pins.upload(this.renderer);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const { ratio, share } = this.picture;
    this.cable.screen(l.width * ratio * share, l.height * ratio * share);
    // rounder keys only where they are large to the eye, not just because the screen is fine
    this.pins.cull(this.vp, (l.height * Math.min(ratio, 1.6)) / 2 / Math.tan(p.fov / 2), u.uQuietAmount.value > 0.985 ? (u.uQuiet.value as Vector4) : null);
    this.picture.draw(this.scene, cam);
    this.dress();

    const at = project(p, l.width / l.height, [mesh.position.x, mesh.position.y, mesh.position.z]);
    const size = ((KEY_SIZE * 2.15) / (at.depth * Math.tan(p.fov / 2))) * l.height * 0.5;
    this.options.events.onKey({ x: ((at.x + 1) / 2) * l.width, y: ((1 - at.y) / 2) * l.height, size, shown: !this.opening && !this.key.flying && at.depth > 0 });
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
    this.cable.dispose();
    this.cap.dispose();
    this.picture.dispose();
    this.renderer.dispose();
  }
}
