"use client";

import { useEffect, useRef } from "react";

const CONTROL = "a, button, summary, [role=button]";

/**
 * The pointer is a small key. It leans the way it moves and goes down when the visitor presses, and
 * a ring of light closes around whatever control it is on. Only for a mouse or a trackpad.
 */
export default function Cursor() {
  const key = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const k = key.current;
    const r = ring.current;
    if (!k || !r || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    let x = 0;
    let y = 0;
    let lean = { x: 0, y: 0 };
    let last = { x: 0, y: 0 };
    let on: Element | null = null;
    let frame = 0;
    let seen = false;

    const place = () => {
      k.style.transform = `translate(${x}px, ${y}px) rotate(${-14 + lean.x * 0.9}deg) skewX(${-lean.x * 0.5}deg) scaleY(${1 - Math.min(Math.abs(lean.y) * 0.012, 0.18)})`;
    };
    /** The ring takes the shape of the control under the pointer. */
    const hug = () => {
      if (!on) return;
      const b = on.getBoundingClientRect();
      const gap = 7;
      r.style.width = `${b.width + gap * 2}px`;
      r.style.height = `${b.height + gap * 2}px`;
      r.style.translate = `${b.left - gap}px ${b.top - gap}px`;
      const round = parseFloat(getComputedStyle(on).borderTopLeftRadius) || 6;
      r.style.borderRadius = `${Math.min(round, b.height / 2) + gap * 0.7}px`;
    };
    // runs only while the key leans; at rest nothing is left to do
    const settle = () => {
      const vx = x - last.x;
      const vy = y - last.y;
      last = { x, y };
      lean = { x: lean.x + (Math.max(-26, Math.min(26, vx)) - lean.x) * 0.24, y: lean.y + (Math.max(-26, Math.min(26, vy)) - lean.y) * 0.24 };
      const still = Math.abs(lean.x) + Math.abs(lean.y) < 0.05;
      if (still) lean = { x: 0, y: 0 };
      place();
      if (on) hug();
      frame = still ? 0 : requestAnimationFrame(settle);
    };
    const find = (target: EventTarget | null) => {
      const hit = target instanceof Element ? target.closest(CONTROL) : null;
      if (hit === on) return;
      on = hit;
      const big = hit?.classList.contains("the-key");
      root.dataset.pointing = !hit ? "none" : big ? "key" : "control";
      // on apricot an apricot key would be lost
      k.dataset.dark = String(big || !!hit?.matches(".cap-main, [data-down=true]"));
      if (hit && !big) hug();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      ({ clientX: x, clientY: y } = e);
      if (!seen) {
        seen = true;
        last = { x, y };
        root.dataset.cursor = "on";
      }
      find(e.target);
      place();
      if (!calm && !frame) frame = requestAnimationFrame(settle);
    };
    const press = (e: PointerEvent) => e.pointerType !== "touch" && (root.dataset.pressed = "true");
    const release = () => delete root.dataset.pressed;
    const leave = () => {
      seen = false;
      on = null;
      root.dataset.cursor = "off";
    };
    // the page can move under a pointer that stands still
    const scroll = () => {
      if (!seen) return;
      find(document.elementFromPoint(x, y));
      hug();
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    window.addEventListener("pointercancel", release, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    document.documentElement.addEventListener("mouseleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("scroll", scroll);
      document.documentElement.removeEventListener("mouseleave", leave);
      delete root.dataset.cursor;
      delete root.dataset.pointing;
    };
  }, []);

  return (
    <div aria-hidden="true" className="cursor">
      <div ref={ring} className="cursor-ring" />
      <div ref={key} className="cursor-key">
        <span />
      </div>
    </div>
  );
}
