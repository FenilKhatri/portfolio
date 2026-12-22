"use client";

import { useEffect, useRef } from "react";
import type { Box } from "@/stage/camera";
import { moods } from "@/stage/mood";
import { stopIndex, stops } from "@/stage/score";
import type { StopId } from "@/stage/score";
import type { Stage, Tier } from "@/stage/stage";
import { connectStage, setLights, setScene, stageStore } from "@/stage/store";
import type { Layout } from "@/stage/views";
import KeyButton from "./KeyButton";
import type { KeyPlace } from "./KeyButton";

type NavigatorExtras = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** Whether there is a graphics chip to draw with. Asked before loading any 3D code, so nobody downloads it for nothing. */
function hasGraphics() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** How many keys this device should get, or none. How finely they are drawn is measured by the stage itself. */
function pickTier(): Tier | null {
  const nav = navigator as NavigatorExtras;
  if (nav.connection?.saveData || !hasGraphics()) return null;
  const small = window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 600;
  const modest = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
  return small || modest ? "lite" : "high";
}

/** Longest wait for the film, in ms. After that the page shows itself, and the 3D joins it when it is ready. */
const PATIENCE = 6500;

/** The film plays when the page is opened or reloaded, not on the way back to it or behind a link to a section. */
function wantsOpening() {
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  const kind = entry?.type ?? "navigate";
  if (kind === "back_forward" || (kind === "navigate" && window.location.hash)) return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const share = (r: DOMRect, left: number, top: number, w: number, h: number): Box => ({ x: (r.left - left) / w, y: (r.top - top) / h, w: r.width / w, h: r.height / h });

/** The canvas fills the screen as it is without the browser's bars, so positions on it are shares of its own size. */
const canvasSize = () => {
  const c = document.querySelector(".stage-canvas");
  return { width: c?.clientWidth || window.innerWidth, height: c?.clientHeight || window.innerHeight };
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
  const sky = useRef<HTMLDivElement>(null);
  const key = useRef<KeyPlace>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;

    let stage: Stage | null = null;
    let gone = false;
    const root = document.documentElement;

    let film = wantsOpening();
    const timers: number[] = [];
    const later = (ms: number, act: () => void) => void timers.push(window.setTimeout(act, ms));
    if (film) {
      // it leads to the first screen, wherever the page was left
      window.history.scrollRestoration = "manual";
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: "instant" });
      later(PATIENCE, () => {
        if (stageStore.get().scene !== "curtain") return;
        film = false;
        setScene("open");
      });
    } else setScene("open");
    // anything the visitor does cuts it short
    const hurry = () => {
      const { scene, mode } = stageStore.get();
      if (scene === "open") return;
      if (scene === "opening" && mode === "live") stage?.skip();
      else if (scene === "opening") setScene("open");
      else film = false;
    };
    for (const e of ["wheel", "touchmove", "keydown"] as const) window.addEventListener(e, hurry, { passive: true });

    // The sky is one element of its own. Colours set on the root would restyle the whole page on every frame.
    const paintSky = (top: string, haze: string, horizon: number) => {
      const s = sky.current?.style;
      s?.setProperty("--sky", top);
      s?.setProperty("--haze", haze);
      s?.setProperty("--horizon", `${Math.max(horizon, 6)}%`);
    };
    // without 3D the page dresses its own sky for each stop
    const dress = () => {
      const { stop, lights } = stageStore.get();
      const { sky: top, haze } = moods[stop];
      paintSky(top[lights ? 1 : 0], haze[lights ? 1 : 0], stop === "top" || stop === "contact" ? 46 : 14);
    };
    let undress = () => {};
    const flat = () => {
      connectStage({ press() {}, release() {}, tap() {}, attend() {}, lights() {}, skip: hurry });
      root.dataset.stage = "flat";
      stageStore.set({ mode: "flat" });
      dress();
      undress = stageStore.subscribe(dress);
      if (stageStore.get().scene === "open") return;
      if (!film) return setScene("open");
      setScene("opening");
      later(2500, () => setScene("open"));
    };

    let layout = measure();
    /** a point on screen in clip space */
    const toClip = (x: number, y: number) => ({ x: (x / layout.width) * 2 - 1, y: 1 - (y / layout.height) * 2 });

    // without 3D the page still knows which stop it's on, from scrolling alone
    const follow = () => {
      if (stage) stage.scroll(window.scrollY);
      else {
        let [best] = layout.marks;
        for (const m of layout.marks) if (Math.abs(m.at - window.scrollY) < Math.abs(best.at - window.scrollY)) best = m;
        if (best && best.id !== stageStore.get().stop) stageStore.set({ stop: best.id, next: best.id, step: 3 });
      }
    };
    follow();

    const relayout = () => {
      layout = measure();
      stage?.layout(layout);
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

    const tier = pickTier();
    const load = async () => {
      if (!tier) return flat();
      try {
        const [{ Stage }] = await Promise.all([import("@/stage/stage"), document.fonts.ready]);
        if (gone) return;
        stage = new Stage({
          canvas: el,
          tier,
          still,
          font: getComputedStyle(root).getPropertyValue("--font-key").trim() || "sans-serif",
          pictures: {
            travelbharat: `/stage/travelbharat.webp`,
            eldernest: `/stage/eldernest.webp`,
            freshmart: `/stage/freshmart.webp`,
            portrait: `/stage/portrait.webp`,
            depth: "/stage/portrait-depth.png",
          },
          events: {
            onLeave: (index, from) => stageStore.set({ next: stops[index].id, from }),
            onArrive: (index, from) => stageStore.set({ stop: stops[index].id, next: stops[index].id, from, step: 0 }),
            // headlines answer a press; when the key lands, the new text itself comes up with the wave
            onStrike: (at, byVisitor) => byVisitor && window.dispatchEvent(new CustomEvent("strike", { detail: at })),
            onStep: (step) => stageStore.set({ step }),
            onLights: setLights,
            onKey: (place) => key.current?.place(place),
            onReveal: () => setScene("open"),
            onSky: paintSky,
            onGone: () => {
              stage?.dispose();
              stage = null;
              flat();
            },
          },
        });
        layout = measure();
        stage.layout(layout);
        connectStage({
          press: () => stage?.press(),
          release: () => stage?.release(),
          tap: () => stage?.tap(),
          attend: (x, y) => stage?.attend(x, y),
          lights: (on, from) => stage?.lights(on, from && toClip(from.x, from.y)),
          skip: () => stage?.skip(),
        });
        const able = await stage.start(window.scrollY, () => film);
        if (gone) return;
        if (!able) {
          stage.dispose();
          stage = null;
          return flat();
        }
        root.dataset.stage = "live";
        stageStore.set({ mode: "live" });
        if (stageStore.get().scene === "curtain") setScene(stage.playing ? "opening" : "open");
        if (process.env.NODE_ENV === "development") Object.assign(window, { stage });
      } catch {
        stage = null;
        if (!gone) flat();
      }
    };
    // behind the curtain there is nothing to wait for; otherwise the page may paint and settle first
    const idle = !film && "requestIdleCallback" in window ? window.requestIdleCallback(load, { timeout: 600 }) : window.setTimeout(load, film ? 0 : 120);

    return () => {
      gone = true;
      window.cancelIdleCallback?.(idle);
      window.clearTimeout(idle);
      timers.forEach((t) => window.clearTimeout(t));
      for (const e of ["wheel", "touchmove", "keydown"] as const) window.removeEventListener(e, hurry);
      watch.disconnect();
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onHide);
      connectStage(null);
      undress();
      stage?.dispose();
      root.dataset.stage = "pending";
      stageStore.set({ mode: "pending" });
      setScene("curtain");
    };
  }, []);

  return (
    <>
      <div ref={sky} aria-hidden="true" className="sky" />
      <canvas ref={canvas} aria-hidden="true" className="stage-canvas" />
      <KeyButton ref={key} />
    </>
  );
}

/** Scrolls to the middle of a stop. Short ways glide; for long ones the page jumps and the camera does the travelling. */
export function goToStop(id: StopId) {
  const mark = measure().marks.find((m) => m.id === id);
  if (!mark) return;
  const near = Math.abs(mark.at - window.scrollY) < window.innerHeight * 1.6;
  window.scrollTo({ top: mark.at, behavior: near && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
}

export const nextStop = (id: StopId) => stops[Math.min(stopIndex(id) + 1, stops.length - 1)].id;
