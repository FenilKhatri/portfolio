"use client";

import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { useRef, useState } from "react";
import type { ReactNode, RefObject } from "react";
import * as THREE from "three";
import { Dust } from "./Dust";
import { Haze } from "./Haze";
import { easeOutCubic, phase } from "./ease";
import { Ground } from "./Ground";
import { LAPTOP, Laptop } from "./Laptop";
import { OrbitRing } from "./OrbitRing";
import { Planet } from "./Planet";
import { createRig, Rig } from "./Rig";
import type { RigState } from "./Rig";
import { Shapes } from "./Shapes";

/** Camera field of view and resting distance; the layout below is worked out from these. */
const FOV = 30;
const REST_Z = 10;
/** Height the laptop and its ring need at full size, in scene units (stacked layout). */
const STACKED_H = 2.45;

export type HeroCanvasProps = {
  quality: "full" | "lite";
  /** side-by-side layout (laptop on the right) rather than stacked (laptop above the text) */
  wide: boolean;
  /** stacked layout: the free band above the copy, top and bottom as shares of the canvas height */
  band: { top: number; bottom: number } | null;
  /** 0 → 1 as the hero scrolls out of view */
  scroll: MotionValue<number>;
  /** false while the hero is off-screen: rendering pauses */
  active: boolean;
  /** performance.now() time at which the opening curtain lifts */
  introAt: number;
  /** called once the first frames are on screen */
  onReady: () => void;
  /** called if the browser drops the WebGL context (GPU reset, too many contexts) */
  onLost: () => void;
};

/** The laptop's own motion: rises in with the intro, floats, leans toward the pointer, turns away on scroll. */
function LaptopMotion({ rigRef, wide, children }: { rigRef: RefObject<RigState>; wide: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const base = wide ? [0.42, -0.58, 0.1] : [0.38, -0.3, 0.05];
  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const { t, px, py, scroll } = rigRef.current;
    const rise = easeOutCubic(phase(t, 0, 1.9));
    const idle = Math.max(t, 0);
    g.position.y = -0.6 * (1 - rise) + Math.sin(idle * 0.8) * 0.06;
    g.rotation.set(
      base[0] - py * 0.1 + Math.sin(idle * 0.6) * 0.015 + (1 - rise) * 0.3,
      base[1] + px * 0.24 + (1 - rise) * 0.5 + scroll * 0.55,
      base[2] + Math.sin(idle * 0.5) * 0.02
    );
  });
  return <group ref={group}>{children}</group>;
}

/** Tells the page once a few frames have rendered, so the still underneath can fade out. */
function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 3) onReady();
  });
  return null;
}

function Scene({ quality, wide, band, scroll, rigRef, onReady }: Omit<HeroCanvasProps, "active" | "introAt" | "onLost"> & { rigRef: RefObject<RigState> }) {
  const lite = quality === "lite";
  const size = useThree((s) => s.size);
  const halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * REST_Z;
  const halfW = halfH * (size.width / Math.max(size.height, 1));
  // side by side: laptop in the right half. Stacked: centred in the band above the copy, sized to fit it.
  const { top, bottom } = band ?? { top: 0.1, bottom: 0.5 };
  const bandScale = Math.min(1, (halfW * 2 * 0.74) / LAPTOP.W, ((bottom - top) * 2 * halfH) / STACKED_H);
  const scale = wide ? Math.min(0.92, halfW / 4.6) : Math.max(0.42, bandScale);
  const anchor: [number, number, number] = wide ? [halfW * 0.4, 0.08, 0] : [0, halfH * (1 - (top + bottom)) - 0.12 * scale, 0];

  return (
    <>
      <Rig rigRef={rigRef} scroll={scroll} />
      {/* opaque, in the page colour: glass refraction needs a solid backdrop to sample */}
      <color attach="background" args={["#0b0b0b"]} />
      <fog attach="fog" args={["#0b0b0b", 11, 27]} />
      <Haze position={[anchor[0], anchor[1] + 0.3, -7]} />

      <ambientLight intensity={0.16} />
      <directionalLight position={[3, 5, 6]} intensity={2.2} color="#f3eee8" />
      <directionalLight position={[-5, 2.5, -7]} intensity={1.9} color="#ff4a1c" />
      <directionalLight position={[7, 1.5, -5]} intensity={1.5} color="#7f90b4" />

      {/* studio reflections, rendered once from light panels: no image download */}
      <Environment frames={1} resolution={lite ? 128 : 256} environmentIntensity={1.25}>
        <Lightformer form="rect" intensity={2.4} position={[0, 4, 3]} scale={[8, 1.6, 1]} />
        <Lightformer form="rect" intensity={1.9} position={[0, 6, -4]} scale={[10, 2.5, 1]} />
        <Lightformer form="rect" intensity={1.8} position={[-6, 1, 1]} scale={[2.5, 7, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[6, 0.5, 2]} scale={[2.5, 7, 1]} />
        <Lightformer form="ring" color="#ff4a1c" intensity={4} position={[-3, -1, -6]} scale={2.5} />
      </Environment>

      <group position={anchor} scale={scale}>
        <LaptopMotion rigRef={rigRef} wide={wide}>
          {/* turn about the laptop's visual centre, not its base */}
          <group position={[0, -0.62, 0.2]}>
            <Laptop rigRef={rigRef} />
          </group>
        </LaptopMotion>
        <OrbitRing rigRef={rigRef} radius={2.05} />
      </group>

      <Shapes rigRef={rigRef} lite={lite} wide={wide} anchor={anchor} />
      <Dust rigRef={rigRef} count={lite ? 110 : 300} />
      <Ground lite={lite} />
      <Planet position={wide ? [-19.6, -15.7, -22] : [-13.1, -16.6, -22]} radius={14.3} />
      <Ready onReady={onReady} />
    </>
  );
}

export default function HeroCanvas({ quality, wide, band, scroll, active, introAt, onReady, onLost }: HeroCanvasProps) {
  const [dpr, setDpr] = useState(quality === "full" ? 1.75 : 1.5);
  // kept above the scene so a layout switch (resizing across the breakpoint) doesn't replay the intro
  const rigRef = useRef<RigState>(createRig(introAt));
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, dpr]}
      camera={{ fov: FOV, position: [0, 0, 13.2], near: 0.1, far: 80 }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", onLost)}
    >
      {/* drop the resolution if the frame rate struggles */}
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <Scene key={`${quality}-${wide}`} quality={quality} wide={wide} band={band} scroll={scroll} rigRef={rigRef} onReady={onReady} />
    </Canvas>
  );
}
