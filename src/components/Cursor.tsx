"use client";

import { useEffect, useRef } from "react";

const CONTROL = "a, button, [role=button]";

/**
 * The pointer is a glowing point with a ring that follows it a little later. Over anything that can
 * be pressed the ring grows; on a project it says what a click does. Only for a mouse or a trackpad.
 */
export default function Cursor() {
  const cursor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const c = cursor.current;
    if (!c || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const root = document.documentElement;
    let [x, y, rx, ry, frame, before] = [0, 0, 0, 0, 0, 0];
    let seen = false;

    const place = () => {
      c.style.transform = `translate(${x}px, ${y}px)`;
      c.style.setProperty("--x", `${(rx - x).toFixed(1)}px`);
      c.style.setProperty("--y", `${(ry - y).toFixed(1)}px`);
    };
    // runs only while the ring is behind; at rest nothing is left to do
    const follow = (now: number) => {
      const k = 1 - Math.exp(-(before ? Math.min(now - before, 50) : 16) / 62);
      before = now;
      rx += (x - rx) * k;
      ry += (y - ry) * k;
      const there = Math.hypot(x - rx, y - ry) < 0.2;
      if (there) [rx, ry] = [x, y];
      place();
      frame = there ? 0 : requestAnimationFrame(follow);
      if (there) before = 0;
    };
    const find = (target: EventTarget | null) => {
      const hit = target instanceof Element ? target.closest(CONTROL) : null;
      root.dataset.pointing = !hit ? "none" : hit.matches(".screen") ? "screen" : "control";
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      ({ clientX: x, clientY: y } = e);
      if (!seen || calm) [rx, ry] = [x, y];
      if (!seen) {
        seen = true;
        root.dataset.cursor = "on";
      }
      find(e.target);
      place();
      if (!calm && !frame) frame = requestAnimationFrame(follow);
    };
    const press = (e: PointerEvent) => e.pointerType !== "touch" && (root.dataset.pressed = "true");
    const release = () => delete root.dataset.pressed;
    const leave = () => {
      seen = false;
      root.dataset.cursor = "off";
    };
    // the page can move under a pointer that stands still
    const scroll = () => seen && find(document.elementFromPoint(x, y));
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    window.addEventListener("pointercancel", release, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    root.addEventListener("mouseleave", leave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      window.removeEventListener("scroll", scroll);
      root.removeEventListener("mouseleave", leave);
      delete root.dataset.cursor;
      delete root.dataset.pointing;
      delete root.dataset.pressed;
    };
  }, []);

  return (
    <div ref={cursor} aria-hidden="true" className="cursor">
      <span>
        <b>Open</b>
      </span>
      <i />
    </div>
  );
}
