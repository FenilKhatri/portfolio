"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { createGlowTexture } from "./glow";

function createHaze() {
  const texture = createGlowTexture(256);
  return {
    texture,
    material: new THREE.SpriteMaterial({ map: texture, color: "#2a3142", opacity: 0.75, transparent: true, depthWrite: false, fog: false }),
  };
}

/** A broad, cool glow behind the laptop, so it doesn't float in flat black. */
export function Haze({ position }: { position: [number, number, number] }) {
  const [haze] = useState(createHaze);
  useEffect(
    () => () => {
      haze.texture.dispose();
      haze.material.dispose();
    },
    [haze]
  );
  return <sprite material={haze.material} position={position} scale={[22, 15, 1]} />;
}
