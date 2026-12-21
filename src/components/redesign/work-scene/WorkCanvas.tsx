"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { showcase } from "@/data/redesign";
import { LAPTOP, LaptopModel, LID_CLOSED, LID_OPEN } from "../hero-scene/LaptopModel";
import { Studio } from "../hero-scene/Studio";
import { createProjectScreens } from "./projectScreens";
import { workFrame } from "./timeline";

const N = showcase.length;
const FOV = 30;
const CAM_Z = 9.5;
/** A slightly different angle per project, so each one lands with its own pose. */
const TURN = [0, 0.12, -0.1];

export type WorkCanvasProps = {
  quality: "full" | "lite";
  /** 0 → 1 across the pinned section */
  progress: MotionValue<number>;
  /** side-by-side layout (desktop) rather than laptop-above-notes (phones, tablets) */
  wide: boolean;
  /** false while the section is off-screen: rendering pauses */
  active: boolean;
};

function WorkScene({ progress, wide }: Pick<WorkCanvasProps, "progress" | "wide">) {
  const [screens] = useState(createProjectScreens);
  const body = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const display = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.PointLight>(null);
  const pointer = useRef({ x: 0, y: 0, tx: 0, ty: 0, fine: false });
  const size = useThree((s) => s.size);

  // fit the laptop to the stage, whatever its shape
  const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_Z;
  const halfW = halfH * (size.width / Math.max(size.height, 1));
  const scale = Math.min(1.65, (halfW * 2 * 0.9) / (LAPTOP.W * 1.05), (halfH * 2 * 0.84) / 2.3);

  useEffect(() => () => screens.dispose(), [screens]);

  useEffect(() => {
    const p = pointer.current;
    p.fine = window.matchMedia("(pointer: fine)").matches;
    if (!p.fine) return;
    const onMove = (e: PointerEvent) => {
      p.tx = (e.clientX / window.innerWidth) * 2 - 1;
      p.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  useFrame((state, delta) => {
    const f = workFrame(progress.get(), N);
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const p = pointer.current;
    p.x = THREE.MathUtils.damp(p.x, p.tx, 2.5, dt);
    p.y = THREE.MathUtils.damp(p.y, p.ty, 2.5, dt);

    // the screen shows the current project, dimmed while the lid dips
    const mat = display.current?.material as THREE.MeshBasicMaterial | undefined;
    if (mat) {
      const tex = screens.textures[f.index];
      if (mat.map !== tex) mat.map = tex;
      mat.color.setScalar(f.screen);
    }
    if (lid.current) lid.current.rotation.x = LID_CLOSED + (LID_OPEN - LID_CLOSED) * f.open;
    if (glow.current) glow.current.intensity = 2.4 * f.screen;

    // flies in from above, shut, then settles into a pose that faces the notes
    const g = body.current;
    if (!g) return;
    const away = 1 - f.arrive;
    g.position.y = away * 3.6 + Math.sin(t * 0.8) * 0.04 * f.arrive;
    g.position.x = away * (wide ? 0.6 : 0);
    g.rotation.x = (wide ? 0.2 : 0.24) + away * 0.7 - p.y * 0.08;
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, (wide ? -0.22 : -0.04) + TURN[f.index] + p.x * 0.2 - away * 0.9, 4, dt);
    g.rotation.z = (wide ? 0.03 : 0) + away * 0.3 + Math.sin(t * 0.5) * 0.012;
  });

  return (
    <group scale={scale} position={[0, -0.05, 0]}>
      <group ref={body}>
        {/* turn about the laptop's visual centre, not its base */}
        <group position={[0, -0.62, 0.2]}>
          <LaptopModel screen={screens.material} lidRef={lid} displayRef={display} glowRef={glow} />
        </group>
      </group>
    </group>
  );
}

/** The Selected work laptop: the hero's laptop again, now showing each project's live site. */
export default function WorkCanvas({ quality, progress, wide, active }: WorkCanvasProps) {
  const [dpr, setDpr] = useState(quality === "full" ? 1.75 : 1.5);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, dpr]}
      camera={{ fov: FOV, position: [0, 0.15, CAM_Z], near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", stencil: false }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <Studio lite={quality === "lite"} />
      <WorkScene progress={progress} wide={wide} />
    </Canvas>
  );
}
