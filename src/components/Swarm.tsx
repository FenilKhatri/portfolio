"use client";

import { useEffect, useRef } from "react";
import { sections } from "@/content/site";
import type { Box, Engine, Plan, StopPlan } from "@/swarm/engine";
import type { Bitmap } from "@/swarm/shapes";
import { film, store } from "@/swarm/store";

type NavigatorExtras = Navigator & { connection?: { saveData?: boolean } };

/** Whether there is a graphics chip to draw with. Asked before loading the engine, so nobody downloads it for nothing. */
function hasGraphics() {
  if ((navigator as NavigatorExtras).connection?.saveData) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

/** Longest wait for the drawing, in ms, with and without the opening. After that the page shows itself, and the drawing joins it when it is ready. */
const PATIENCE = { film: 6500, page: 1500 };
/** The counter takes this long at least, in ms, so it can be seen counting. */
const COUNTING = 1150;

/** The opening plays when the page is opened or reloaded, not on the way back to it or behind a link to a section. */
function wantsFilm() {
  const [entry] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  const kind = entry?.type ?? "navigate";
  if (kind === "back_forward" || (kind === "navigate" && window.location.hash)) return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Reads from the page where everything is. CSS decides the layout, the drawing follows it. */
function measure(screen: HTMLElement): Plan {
  const page = document.documentElement;
  const width = page.clientWidth;
  const y = window.scrollY;
  const place = (el: Element): Box => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top + y, w: r.width, h: r.height };
  };
  const found = [...document.querySelectorAll<HTMLElement>("[data-stop]")];
  const stops = found.map((el): StopPlan => {
    const box = place(el);
    const style = getComputedStyle(el);
    const share = (name: string, or: number) => {
      const v = parseFloat(style.getPropertyValue(name));
      return Number.isFinite(v) ? v / 100 : or;
    };
    return {
      kind: el.dataset.stop as StopPlan["kind"],
      box,
      photo: el.querySelector("img") ?? undefined,
      light: el.dataset.light ?? "#ff4a26",
      thread: [share("--thread", 0.5) * width, share("--thread-wide", 0.1) * width, share("--thread-hold", 0.4)],
      knots: el.dataset.stop === "path" ? [...document.querySelectorAll("[data-knot]")].map((k) => (place(k).y + place(k).h / 2 - box.y) / box.h) : undefined,
    };
  });
  return {
    width,
    height: screen.offsetHeight,
    page: page.scrollHeight,
    unit: parseFloat(getComputedStyle(page).fontSize) / 16,
    stops,
    words: [...document.querySelectorAll<HTMLElement>("[data-word]")].map((el) => ({
      text: el.textContent!.toUpperCase(),
      box: place(el),
      of: found.findIndex((s) => s.id === el.dataset.word),
    })),
  };
}

/** A picture as bytes. */
async function bitmap(src: string): Promise<Bitmap> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}

/** The drawing behind the page, and everything that keeps the two in step. */
export default function Swarm() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const screen = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ruler = screen.current;
    if (!el || !ruler) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lite = window.matchMedia("(pointer: coarse)").matches || Math.min(window.innerWidth, window.innerHeight) < 600;
    const root = document.documentElement;
    let engine: Engine | null = null;
    let plan: Plan | null = null;
    let gone = false;

    /* ---------- the opening ---------- */

    let opening = wantsFilm();
    const timers: number[] = [];
    const later = (ms: number, act: () => void) => void timers.push(window.setTimeout(act, ms));
    if (opening) {
      // it leads to the first screen, wherever the page was left
      window.history.scrollRestoration = "manual";
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    later(opening ? PATIENCE.film : PATIENCE.page, () => {
      if (store.get().scene !== "curtain") return;
      opening = false;
      store.set({ scene: "open" });
    });
    // the counter: how much has really arrived, but never faster than it can be read
    const parts = { engine: 0, map: 0, fonts: 0, photo: 0 };
    let counter = 0;
    let shownCount = 0;
    const began = performance.now();
    let before = began;
    const count = (now: number) => {
      const there = parts.engine * 0.4 + parts.map * 0.2 + parts.fonts * 0.1 + parts.photo * 0.3;
      const t = Math.min(1, (now - began) / COUNTING);
      const goal = Math.min(there, 1 - (1 - t) ** 2.2);
      shownCount = Math.max(shownCount, Math.min(goal, shownCount + (now - before) / 260));
      before = now;
      film.count(shownCount);
      engine?.counted(shownCount);
      if (shownCount < 1 && opening && !gone) counter = requestAnimationFrame(count);
    };
    if (opening) counter = requestAnimationFrame(count);

    // anything the visitor does cuts it short
    const hurry = () => {
      if (store.get().scene !== "open") engine?.skip();
    };
    film.onSkip(hurry);
    const hasty = ["wheel", "touchmove", "keydown"] as const;
    for (const e of hasty) window.addEventListener(e, hurry, { passive: true });

    /* ---------- the page ---------- */

    // which section is being read, and which plate of the stack
    const plates = [...document.querySelectorAll<HTMLElement>("[data-plate]")];
    const meter = document.querySelector<HTMLElement>(".top-button");
    let hovered = -1;
    const follow = () => {
      engine?.stir();
      const line = window.innerHeight * 0.45;
      let here: ReturnType<typeof store.get>["here"] = "top";
      for (const { id } of sections) if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < line) here = id;
      if (window.innerHeight + window.scrollY > root.scrollHeight - 4) here = "contact";
      store.set({ here });
      const all = root.scrollHeight - window.innerHeight;
      meter?.style.setProperty("--read", all > 0 ? Math.min(window.scrollY / all, 1).toFixed(4) : "0");
      if (!lite) return;
      const middle = window.innerHeight * 0.5;
      hovered = plates.findIndex((p) => {
        const r = p.getBoundingClientRect();
        return r.top < middle && r.bottom > middle;
      });
      engine?.plate(hovered);
    };
    follow();

    // phones resize the window whenever the address bar slides away; only a real change of shape counts
    let shape = "";
    const relayout = () => {
      const now = [root.clientWidth, root.scrollHeight, ruler.offsetHeight].join();
      if (now === shape) return;
      shape = now;
      if (engine) engine.layout((plan = measure(ruler)));
      follow();
    };
    const watch = new ResizeObserver(relayout);
    watch.observe(document.body);

    const onMove = (e: PointerEvent) => {
      if (!engine || !plan) return;
      engine.point({ x: e.clientX, y: e.clientY });
      if (e.pointerType === "touch") return;
      const target = e.target as Element;
      const stop = target.closest?.("[data-stop]");
      engine.hover(stop ? plan.stops.findIndex((s) => s.photo && stop.contains(s.photo)) : -1);
      engine.plate(plates.findIndex((p) => p.contains(target)));
    };
    const onLeave = (e: PointerEvent) => e.pointerType === "touch" && engine?.point(null);
    const onOut = () => {
      engine?.point(null);
      engine?.hover(-1);
      engine?.plate(-1);
    };
    const onHide = () => (document.hidden ? engine?.pause() : engine?.resume());
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", relayout);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("pointerup", onLeave, { passive: true });
    window.addEventListener("pointercancel", onLeave, { passive: true });
    root.addEventListener("mouseleave", onOut);
    document.addEventListener("visibilitychange", onHide);
    const unlisten = store.subscribe(() => engine?.show(store.get().dots));

    /* ---------- the drawing ---------- */

    const flat = () => {
      engine?.dispose();
      engine = null;
      store.set({ mode: "flat", scene: "open" });
    };
    const load = async () => {
      if (!hasGraphics()) return flat();
      try {
        const style = getComputedStyle(root);
        // the family alone: a fallback that isn't installed would count as a font that failed to load
        const [giant, display, text] = ["--font-giant", "--font-display", "--font-text"].map((n) => style.getPropertyValue(n).split(",")[0].trim());
        const mark = <T,>(part: keyof typeof parts, p: Promise<T>) => p.then((v) => ((parts[part] = 1), v));
        const [{ Engine }, { plates: drawPlates, atSign }, map] = await Promise.all([
          mark("engine", import("@/swarm/engine")),
          import("@/swarm/drawings"),
          mark("map", bitmap("/work/fenil-dots.webp")),
          mark("fonts", Promise.all([document.fonts.load(`20px ${giant}`, "FENIL"), document.fonts.load(`20px ${display}`, "FENIL"), document.fonts.load(`600 20px ${text}`, "@")])),
        ]);
        if (gone) return;
        engine = new Engine({ canvas: el, lite, still, fonts: [giant, display], map, plates: drawPlates(), at: atSign(text), scroll: () => window.scrollY, events: { onGone: flat, onShow: () => store.set({ scene: "open" }) } });
        // from here on CSS leaves words and pictures to the engine, and measures them for it
        store.set({ mode: "live" });
        engine.layout((plan = measure(ruler)));
        if (!engine.start(opening)) return flat();
        store.set({ scene: opening ? "film" : "open" });
        engine.show(store.get().dots);
        if (process.env.NODE_ENV === "development") Object.assign(window, { engine });
        // the opening ends on his photo, so the counter waits for it, but not for long
        const until = performance.now() + 2500;
        while (!engine.ready && performance.now() < until && !gone) await new Promise((r) => setTimeout(r, 40));
        parts.photo = 1;
      } catch (e) {
        if (process.env.NODE_ENV === "development") console.error(e);
        if (!gone) flat();
      }
    };
    const timer = window.setTimeout(load, 0);

    return () => {
      gone = true;
      window.clearTimeout(timer);
      cancelAnimationFrame(counter);
      timers.forEach((t) => window.clearTimeout(t));
      for (const e of hasty) window.removeEventListener(e, hurry);
      watch.disconnect();
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", relayout);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      window.removeEventListener("pointerup", onLeave);
      window.removeEventListener("pointercancel", onLeave);
      root.removeEventListener("mouseleave", onOut);
      document.removeEventListener("visibilitychange", onHide);
      unlisten();
      film.onSkip(null);
      engine?.dispose();
      store.set({ mode: "pending", scene: "curtain" });
    };
  }, []);

  return (
    <div aria-hidden="true" className="swarm">
      <div ref={screen} className="h-lvh" />
      <canvas ref={canvas} />
    </div>
  );
}
