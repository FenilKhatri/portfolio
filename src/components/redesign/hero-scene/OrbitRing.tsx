"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { easeOutCubic, phase } from "./ease";
import { createGlowTexture } from "./glow";
import type { RigState } from "./Rig";

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// uv.x runs once around the ring; the head is bright and leaves a fading tail behind it
const fragmentShader = /* glsl */ `
  uniform float uHead;
  uniform float uOpacity;
  uniform vec3 uBase;
  uniform vec3 uHot;
  varying vec2 vUv;
  void main() {
    float behind = fract(uHead - vUv.x);
    float tail = exp(-behind * 7.0);
    vec3 col = mix(uBase, uHot, tail) * (0.55 + tail * 2.2);
    gl_FragColor = vec4(col, (0.28 + 0.72 * tail) * uOpacity);
  }
`;

function createParts(radius: number) {
  const glow = createGlowTexture();
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  return {
    glow,
    ring: new THREE.TorusGeometry(radius, 0.0068, 6, 280),
    ringMat: new THREE.ShaderMaterial({
      uniforms: {
        uHead: { value: 0 },
        uOpacity: { value: 0 },
        uBase: { value: new THREE.Color("#c9ced8") },
        uHot: { value: new THREE.Color("#ffd9cc") },
      },
      vertexShader,
      fragmentShader,
      ...additive,
    }),
    outer: new THREE.TorusGeometry(radius * 1.3, 0.004, 4, 220),
    outerMat: new THREE.MeshBasicMaterial({ color: "#8b93a3", opacity: 0, ...additive }),
    haloMat: new THREE.SpriteMaterial({ map: glow, color: "#ff8a66", opacity: 0, ...additive }),
    coreMat: new THREE.SpriteMaterial({ map: glow, color: "#ffffff", opacity: 0, ...additive }),
  };
}

/** A thin glowing orbit around the laptop, with a spark running along it. */
export function OrbitRing({ rigRef, radius }: { rigRef: RefObject<RigState>; radius: number }) {
  const [parts] = useState(() => createParts(radius));
  const group = useRef<THREE.Group>(null);
  const spark = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const outer = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Sprite>(null);
  const core = useRef<THREE.Sprite>(null);

  useEffect(
    () => () => {
      for (const part of Object.values(parts)) part.dispose();
    },
    [parts]
  );

  useFrame(() => {
    const t = rigRef.current.t;
    const k = easeOutCubic(phase(t, 0.55, 1.6));
    const head = (((t * 0.12) % 1) + 1) % 1; // one lap every ~8 s
    const ringMat = ring.current?.material as THREE.ShaderMaterial | undefined;
    if (ringMat) {
      ringMat.uniforms.uOpacity.value = k;
      ringMat.uniforms.uHead.value = head;
    }
    const fade = (obj: THREE.Mesh | THREE.Sprite | null, amount: number) => {
      if (obj) (obj.material as THREE.Material).opacity = amount;
    };
    fade(outer.current, 0.18 * k);
    fade(halo.current, 0.9 * k);
    fade(core.current, k);
    group.current?.scale.setScalar(0.82 + 0.18 * k);
    const a = head * Math.PI * 2;
    spark.current?.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
  });

  return (
    <group ref={group} rotation={[-1.22, 0.28, -0.3]}>
      <mesh ref={ring} geometry={parts.ring} material={parts.ringMat} />
      <mesh ref={outer} geometry={parts.outer} material={parts.outerMat} rotation={[0.16, 0.22, 0]} />
      <group ref={spark}>
        <sprite ref={halo} material={parts.haloMat} scale={0.75} />
        <sprite ref={core} material={parts.coreMat} scale={0.13} />
      </group>
    </group>
  );
}
