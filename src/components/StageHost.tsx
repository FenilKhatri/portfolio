"use client";

import Lenis from "lenis";
import { useEffect, useRef } from "react";
import type { Box } from "@/stage/camera";
import { moods } from "@/stage/mood";
import { stopIndex, stops } from "@/stage/score";
import type { StopId } from "@/stage/score";
import type { Layout, Stage, Tier } from "@/stage/stage";
import { connectStage, setLights, stageStore } from "@/stage/store";
import KeyButton from "./KeyButton";
import type { KeyPlace } from "./KeyButton";

type NavigatorExtras = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** Asks for the graphics chip before loading any 3D code, so nobody downloads it for nothing. Null without one. */
function graphics(): string | null {
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    let name = String(gl.getParameter(gl.RENDERER));
    if (/webkit/i.test(name)) name = String(gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info")?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return null;
  }
}

/** How much 3D this device should get, or none. The stage only ever turns quality down, so modest chips start lower. */
function pickQuality(): { tier: Tier; level: number } | null {
  const nav = navigator as NavigatorExtras;
  if (nav.connection?.saveData) return null;
  const chip = graphics();
  if (chip === null) return null;
  const small = window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 600;
  const modest = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return { tier: small || modest ? "lite" : "high", level: /intel|mali-[gt][5-7]\d\b|adreno \(tm\) [3-5]/i.test(chip) ? 1 : 0 };
}

const share = (r: DOMRect, left: number, top: number, w: number, h: number): Box => ({ x: (r.left - left) / w, y: (r.top - top) / h, w: r.width / w, h: r.height / h });

/** The canvas fills the screen as it is without the browser's bars, so positions on it are shares of its own size. */
const canvasSize = () => {
  const c = document.querySelector(".stage-canvas");
  return { width: c?.clientWidth || window.innerWidth, height: c?.clientHeight || window.innerHeight };
};

/** A point on screen in clip space. */
const toClip = (x: number, y: number) => {
  const { width, height } = canvasSize();
  return { x: (x / width) * 2 - 1, y: 1 - (y / height) * 2 };
};

/** Reads from the page where every stop, frame and text block is. CSS decides the layout; the camera follows it. */
function measure(): Layout {
  const { width, height } = canvasSize();
  const max = document.documentElement.scrollHeight - window.innerHeight;
  // one screen as CSS counts it (100svh): the opening section is exactly that tall
  const screen = document.querySelector('[data-stop="top"]')?.getBoundingClientRect().height ?? height;
  const marks: Layout["marks"] = [];
  document.querySelectorAll<HTMLElement>("[data-stop]").forEach((el) => {
    const r = el.getBoundingClientRect();
    const id = el.dataset.stop as StopId;
    const at = id === "top" ? 0 : id === "contact" ? max : r.top + window.scrollY + r.height / 2 - screen / 2;
    marks.push({ id, at: Math.min(Math.max(at, 0), max) });
  });
  marks.sort((a, b) => a.at - b.at);

  // Where a panel's top is when its stop is reached. Most stick to the top of the screen; the last one
  // stands on the bottom, which is lower once a phone's bars have slid away.
  const topOf = (panel: HTMLElement) => {
    const r = panel.getBoundingClientRect();
    return panel.dataset.panel === "contact" ? r.bottom - height : r.top;
  };
  const frames: Layout["frames"] = {};
  const texts: Layout["texts"] = {};
  document.querySelectorAll<HTMLElement>("[data-panel]").forEach((panel) => {
    const p = panel.getBoundingClientRect();
    const top = topOf(panel);
    const place = (el: HTMLElement) => share(el.getBoundingClientRect(), p.left, top, width, height);
    const ids = (panel.dataset.panel ?? "").split(" ") as StopId[];
    const frame = panel.querySelector<HTMLElement>("[data-frame]");
    for (const id of ids) {
      if (frame) frames[id] = place(frame);
      const text = panel.querySelector<HTMLElement>(`[data-text~="${id}"]`) ?? panel.querySelector<HTMLElement>("[data-text]");
      if (text) texts[id] = place(text);
    }
  });
  const horizon = (id: string, fallback: number) => {
    const panel = document.querySelector<HTMLElement>(`[data-panel="${id}"]`);
    const line = panel?.querySelector<HTMLElement>("[data-horizon]");
    if (!panel || !line) return fallback;
    return (line.getBoundingClientRect().bottom - topOf(panel)) / height;
  };
  return { width, height, marks, frames, texts, horizon: { top: horizon("top", 0.5), contact: horizon("contact", 0.5) } };
}

/** The fixed canvas behind the page, and everything that keeps it in step with scrolling, pointer and layout. */
export default function StageHost() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const key = useRef<KeyPlace>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const lenis = still || !fine ? null : new Lenis({ autoRaf: true, anchors: true, lerp: 0.12 });

    let stage: Stage | null = null;
    let gone = false;
    const root = document.documentElement;

    // without 3D the page dresses its own sky for each stop
    const dress = () => {
      const { stop, lights } = stageStore.get();
      const { sky, haze } = moods[stop];
      root.style.setProperty("--sky", sky[lights ? 1 : 0]);
      root.style.setProperty("--haze", haze[lights ? 1 : 0]);
      root.style.setProperty("--horizon", stop === "top" || stop === "contact" ? "46%" : "14%");
    };
    let undress = () => {};
    const flat = () => {
      connectStage(null);
      root.dataset.stage = "flat";
      stageStore.set({ mode: "flat" });
      dress();
      undress = stageStore.subscribe(dress);
    };

    // without 3D the page still knows which stop it's on, from scrolling alone
    let marks = measure().marks;
    const follow = () => {
      if (stage) stage.scroll(window.scrollY);
      else {
        let best = marks[0];
        for (const m of marks) if (Math.abs(m.at - window.scrollY) < Math.abs(best.at - window.scrollY)) best = m;
        if (best && best.id !== stageStore.get().stop) stageStore.set({ stop: best.id, next: best.id, step: 3 });
      }
    };
    follow();

    const relayout = () => {
      const l = measure();
      marks = l.marks;
      stage?.layout(l);
      follow();
    };
    // phones resize the window when the address bar slides away; only a real change of shape counts
    let shape = { w: window.innerWidth, h: window.innerHeight };
    const onResize = () => {
      const next = { w: window.innerWidth, h: window.innerHeight };
      if (!fine && next.w === shape.w && Math.abs(next.h - shape.h) < 140) return;
      shape = next;
      relayout();
    };
    const watch = new ResizeObserver(() => relayout());
    watch.observe(document.body);

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const p = toClip(e.clientX, e.clientY);
      stage?.point(p.x, p.y);
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button, input, [role=button]")) return;
      if (window.getSelection()?.toString()) return;
      const p = toClip(e.clientX, e.clientY);
      stage?.poke(p.x, p.y);
    };
    const onHide = () => (document.hidden ? stage?.pause() : stage?.resume());
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onHide);

    const quality = pickQuality();
    const load = async () => {
      if (!quality) return flat();
      const { tier, level } = quality;
      try {
        const [{ Stage }] = await Promise.all([import("@/stage/stage"), document.fonts.ready]);
        if (gone) return;
        const size = tier === "lite" ? "-small" : "";
        stage = new Stage({
          canvas: el,
          tier,
          level,
          still,
          font: getComputedStyle(root).getPropertyValue("--font-key").trim() || "sans-serif",
          pictures: {
            travelbharat: `/stage/travelbharat${size}.webp`,
            eldernest: `/stage/eldernest${size}.webp`,
            freshmart: `/stage/freshmart${size}.webp`,
            portrait: `/stage/portrait${size}.webp`,
            depth: "/stage/portrait-depth.png",
          },
          events: {
            onLeave: (index, from) => stageStore.set({ next: stops[index].id, from }),
            onArrive: (index, from) => stageStore.set({ stop: stops[index].id, next: stops[index].id, from, step: 0 }),
            onStrike: (at) => window.dispatchEvent(new CustomEvent("strike", { detail: at })),
            onStep: (step) => stageStore.set({ step }),
            onLights: setLights,
            onKey: (place) => key.current?.place(place),
            onSky: (sky, haze, horizon) => {
              root.style.setProperty("--sky", sky);
              root.style.setProperty("--haze", haze);
              root.style.setProperty("--horizon", `${horizon}%`);
            },
            onGone: () => {
              stage?.dispose();
              stage = null;
              flat();
            },
          },
        });
        stage.layout(measure());
        connectStage({
          press: () => stage?.press(),
          release: () => stage?.release(),
          tap: () => stage?.tap(),
          attend: (x, y) => stage?.attend(x, y),
          lights: (on, from) => stage?.lights(on, from && toClip(from.x, from.y)),
        });
        await stage.start(window.scrollY);
        if (gone) return;
        root.dataset.stage = "live";
        stageStore.set({ mode: "live" });
        if (process.env.NODE_ENV === "development") Object.assign(window, { stage });
      } catch {
        stage = null;
        if (!gone) flat();
      }
    };
    // let the page paint and settle first
    const idle = window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 600 }) : window.setTimeout(load, 120);

    return () => {
      gone = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else window.clearTimeout(idle as number);
      watch.disconnect();
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onHide);
      connectStage(null);
      undress();
      stage?.dispose();
      lenis?.destroy();
      root.dataset.stage = "pending";
      stageStore.set({ mode: "pending" });
    };
  }, []);

  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="stage-canvas" />
      <KeyButton ref={key} />
    </>
  );
}

/** Scrolls to the middle of a stop. */
export function goToStop(id: StopId) {
  const mark = measure().marks.find((m) => m.id === id);
  if (mark) window.scrollTo({ top: mark.at, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export const nextStop = (id: StopId) => stops[Math.min(stopIndex(id) + 1, stops.length - 1)].id;
