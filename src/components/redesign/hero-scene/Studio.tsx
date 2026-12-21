"use client";

import { Environment, Lightformer } from "@react-three/drei";

/** Lights and reflections for the laptop scenes: a warm key, an ember rim, a cool back light, and studio panels. */
export function Studio({ lite }: { lite: boolean }) {
  return (
    <>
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
    </>
  );
}
