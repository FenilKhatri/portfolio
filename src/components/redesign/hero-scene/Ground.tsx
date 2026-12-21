"use client";

import { useEffect, useState } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { seeded } from "./glow";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function createGround(segX: number, segY: number) {
  const noise = new SimplexNoise({ random: seeded(42) });
  const geometry = new THREE.PlaneGeometry(56, 24, segX, segY);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // becomes depth: +y is far away
    // ridged noise: sharp crests, the look of dark rock
    let h = 0;
    let amp = 1;
    let f = 0.15;
    for (let o = 0; o < 4; o++) {
      const n = 1 - Math.abs(noise.noise(x * f, y * f));
      h += n * n * amp;
      amp *= 0.5;
      f *= 2.05;
    }
    const far = smoothstep(-12, 8, y);
    const right = smoothstep(-16, 14, x); // taller on the right, lower under the planet on the left
    pos.setZ(i, h * (0.25 + 1.7 * far * (0.3 + 0.7 * right)) - 0.3);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ color: "#17171b", roughness: 0.9, metalness: 0.08, flatShading: true });
  return { geometry, material };
}

/** Dark rocky ground along the bottom of the scene, caught by an ember rim light from behind. */
export function Ground({ lite }: { lite: boolean }) {
  const [ground] = useState(() => (lite ? createGround(96, 40) : createGround(168, 72)));
  useEffect(
    () => () => {
      ground.geometry.dispose();
      ground.material.dispose();
    },
    [ground]
  );
  return <mesh geometry={ground.geometry} material={ground.material} rotation={[-Math.PI / 2, 0, 0]} position={[0, -4.6, -6.5]} />;
}
