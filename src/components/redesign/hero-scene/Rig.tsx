"use client";

import { useFrame } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useEffect } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { easeOutQuart, phase } from "./ease";

/** Shared, per-frame scene state. Lives in a ref; written by the Rig, read by every object. */
export type RigState = {
  /** performance.now() time at which the intro may begin (when the opening curtain lifts) */
  introAt: number;
  /** when the intro actually began: the later of introAt and the first rendered frame */
  startAt: number;
  /** seconds since the intro began; negative before it */
  t: number;
  /** pointer, damped, -1 … 1 */
  px: number;
  py: number;
  /** pointer target */
  tx: number;
  ty: number;
  /** a mouse or trackpad is moving the scene (otherwise it sways on its own) */
  fine: boolean;
  /** 0 while the hero fills the screen → 1 once it has scrolled away */
  scroll: number;
};

export const createRig = (introAt: number): RigState => ({
  introAt,
  startAt: -1,
  t: -1,
  px: 0,
  py: 0,
  tx: 0,
  ty: 0,
  fine: false,
  scroll: 0,
});

/** Camera: dollies in for the intro, follows the pointer a little, drifts back as the page scrolls. */
export function Rig({ rigRef, scroll }: { rigRef: RefObject<RigState>; scroll: MotionValue<number> }) {
  useEffect(() => {
    const fine = window.matchMedia("(pointer: fine)").matches;
    rigRef.current.fine = fine;
    if (!fine) return;
    const onMove = (e: PointerEvent) => {
      rigRef.current.tx = (e.clientX / window.innerWidth) * 2 - 1;
      rigRef.current.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [rigRef]);

  useFrame((state, delta) => {
    const r = rigRef.current;
    const now = performance.now();
    if (r.startAt < 0) {
      // arrived after the curtain lifted (slow connection): the still already showed the laptop open,
      // so start from the settled scene instead of replaying the intro
      r.startAt = now > r.introAt + 400 ? now - 4500 : Math.max(now, r.introAt);
    }
    r.t = (now - r.startAt) / 1000;
    if (!r.fine) {
      // touch screens: a slow sway instead of following a finger
      r.tx = Math.sin(r.t * 0.32) * 0.35;
      r.ty = Math.sin(r.t * 0.23) * 0.2;
    }
    const dt = Math.min(delta, 0.05);
    r.px = THREE.MathUtils.damp(r.px, r.tx, 2.4, dt);
    r.py = THREE.MathUtils.damp(r.py, r.ty, 2.4, dt);
    r.scroll = scroll.get();

    const intro = easeOutQuart(phase(r.t, 0, 2.8));
    const cam = state.camera;
    cam.position.set(r.px * 0.45, r.py * 0.28 + r.scroll * 0.7, 13.2 - 3.2 * intro + r.scroll * 2.4);
    cam.lookAt(0, r.scroll * 0.35, 0);
  });

  return null;
}
