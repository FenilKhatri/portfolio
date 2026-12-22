import { Color } from "three";
import type { IUniform, Vector2, Vector3, Vector4 } from "three";
import { moods } from "./mood.ts";
import { lerp } from "./noise.ts";
import { stopIndex, stops } from "./score.ts";
import type { StopId } from "./score.ts";
import type { Layout } from "./views.ts";

/** Every stop's colours as plain numbers: haze at dusk and by day, then sky at dusk and by day. */
const tones = Object.fromEntries(Object.entries(moods).map(([id, m]) => [id, [...m.haze, ...m.sky].flatMap((c) => new Color().setStyle(c).toArray())])) as Record<StopId, number[]>;

/** What is kept where: how far one can see (near, far), calm, the colours above, and the quiet area's box, softness and strength. */
const NEAR = 0;
const FAR = 1;
const CALM = 2;
const HAZE = 3;
const SKY = 9;
const BOX = 15;
const SOFT = 19;
const AMOUNT = 21;
const COUNT = 22;

type Quiet = { side: string; box: [number, number, number, number]; soft: [number, number]; amount: number };

/**
 * Colours, haze and the area kept quiet for text. Between two stops they follow the page; when a link
 * jumps, they ease over.
 */
export class Look {
  /** everything is as it should be */
  settled = false;
  /** 1 turns the sky and the haze almost black, for the opening */
  dark = 0;
  private readonly now = new Float32Array(COUNT);
  private readonly want = new Float32Array(COUNT);
  private side = "";
  private painted = false;
  private readonly css = new Color();

  /** Moves toward the look between two stops, `t` of the way from one to the other. */
  update(layout: Layout, from: StopId, to: StopId, t: number, dt: number, instant: boolean) {
    const { now, want } = this;
    const a = moods[from];
    const b = moods[to];
    want[NEAR] = lerp(a.fog[0], b.fog[0], t);
    want[FAR] = lerp(a.fog[1], b.fog[1], t);
    want[CALM] = lerp(a.calm, b.calm, t);
    for (let i = 0; i < 12; i++) want[HAZE + i] = lerp(tones[from][i], tones[to][i], t);

    // between two layouts the quiet area fades out and in again; within one it glides
    const qa = quietFor(layout, from);
    const qb = quietFor(layout, to);
    const together = qa.side === qb.side;
    const q = together || t >= 0.5 ? qb : qa;
    const jump = instant || !this.painted;
    const leaving = !jump && q.side !== this.side && now[AMOUNT] > 0.03;
    for (let i = 0; i < 6; i++) {
      const there = i < 4 ? BOX + i : SOFT + i - 4;
      const goal = i < 4 ? (together ? lerp(qa.box[i], qb.box[i], t) : q.box[i]) : q.soft[i - 4];
      if (!leaving && q.side !== this.side) now[there] = goal;
      want[there] = leaving ? now[there] : goal;
    }
    want[AMOUNT] = leaving ? 0 : together ? lerp(qa.amount, qb.amount, t) : q.amount * Math.abs(1 - 2 * t);
    if (!leaving) this.side = q.side;

    const k = 1 - Math.exp(-dt * 14);
    this.settled = !leaving;
    for (let i = 0; i < COUNT; i++) {
      const d = want[i] - now[i];
      if (jump || (d < 0.0003 && d > -0.0003)) now[i] = want[i];
      else {
        now[i] += d * k;
        this.settled = false;
      }
    }
    this.painted = true;
  }

  /** Hands it to the shaders. */
  apply(u: Record<string, IUniform>, dist: number) {
    const { now } = this;
    (u.uFogRange.value as Vector2).set(dist * now[NEAR], dist * now[FAR]);
    (u.uFog.value as Vector3[]).forEach((c, i) => c.fromArray(now, HAZE + i * 3).multiplyScalar(1 - 0.9 * this.dark));
    u.uCalm.value = now[CALM];
    (u.uQuiet.value as Vector4).fromArray(now, BOX);
    (u.uQuietSoft.value as Vector2).fromArray(now, SOFT);
    u.uQuietAmount.value = this.dark ? 0 : now[AMOUNT];
  }

  /** The sky behind it as CSS colours, `day` between 0 and 1. */
  sky(day: number): { top: string; haze: string } {
    const { now, css } = this;
    const style = (at: number) => `#${css.setRGB(lerp(now[at], now[at + 3], day), lerp(now[at + 1], now[at + 4], day), lerp(now[at + 2], now[at + 5], day)).multiplyScalar(1 - 0.9 * this.dark).getHexString()}`;
    return { top: style(SKY), haze: style(HAZE) };
  }
}

/** The part of the screen a stop's text needs: a box in clip space, open to the nearest screen edges. */
function quietFor(l: Layout, id: StopId): Quiet {
  const { text } = stops[stopIndex(id)];
  const t = l.texts[id];
  if (!t) return { side: "none", box: [-9, -9, -9, 9], soft: [0.4, 0.4], amount: 0 };
  const x0 = t.x * 2 - 1;
  const x1 = (t.x + t.w) * 2 - 1;
  const y1 = 1 - t.y * 2;
  const across = t.w > 0.7;
  const upright = l.width < l.height;
  // a paragraph in the corner of an open scene, or along its whole foot
  if (text === "none") {
    if (across) {
      return { side: id, box: [-9, -9, 9, upright ? y1 + 0.05 : y1 - 0.08], soft: [0.4, upright ? 0.22 : 0.42], amount: upright ? 1 : 0.9 };
    }
    return { side: id, box: [-9, -9, x1 - 0.12, y1 - 0.02], soft: [0.55, 0.34], amount: 0.8 };
  }
  // below the scene nothing of it shows through, so nothing there has to be drawn either
  if (across) return { side: "below", box: [-9, -9, 9, y1 - 0.05], soft: [0.4, 0.2], amount: 1 };
  if (text === "left") return { side: "left", box: [-9, -9, x1 - 0.24, 9], soft: [0.44, 0.4], amount: 0.9 };
  return { side: "right", box: [x0 + 0.24, -9, 9, 9], soft: [0.44, 0.4], amount: 0.9 };
}
