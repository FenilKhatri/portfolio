"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { phase } from "./ease";
import { seeded } from "./glow";
import type { RigState } from "./Rig";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  varying float vSeed;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.11 + aSeed * 40.0) * 0.35;
    p.y += sin(uTime * 0.16 + aSeed * 23.0) * 0.25 + uTime * 0.02 * (0.5 + aSeed);
    p.y = mod(p.y + 4.5, 9.0) - 4.5; // drift upward and wrap
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (1.2 + aSeed * 2.6) * uPixelRatio * (6.0 / -mv.z);
    vSeed = aSeed;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + vSeed) + vSeed * 30.0);
    float a = smoothstep(0.5, 0.0, d) * twinkle * uOpacity * (0.25 + 0.5 * vSeed);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.88), a);
  }
`;

function createDust(count: number) {
  const rand = seeded(7);
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * 20;
    pos[i * 3 + 1] = (rand() - 0.5) * 9;
    pos[i * 3 + 2] = -8 + rand() * 11;
    seed[i] = rand();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { geometry, material };
}

/** Fine dust drifting through the light. */
export function Dust({ rigRef, count }: { rigRef: RefObject<RigState>; count: number }) {
  const [dust] = useState(() => createDust(count));
  const points = useRef<THREE.Points>(null);
  const dpr = useThree((s) => s.viewport.dpr);

  useEffect(
    () => () => {
      dust.geometry.dispose();
      dust.material.dispose();
    },
    [dust]
  );

  useFrame((state) => {
    const mat = points.current?.material as THREE.ShaderMaterial | undefined;
    if (!mat) return;
    const u = mat.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uOpacity.value = phase(rigRef.current.t, -0.5, 2.5);
    u.uPixelRatio.value = dpr;
  });

  return <points ref={points} geometry={dust.geometry} material={dust.material} frustumCulled={false} />;
}
