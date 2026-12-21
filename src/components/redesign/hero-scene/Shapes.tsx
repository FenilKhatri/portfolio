"use client";

import { Edges, Float } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { easeOutBack, phase } from "./ease";
import type { RigState } from "./Rig";

type Kind = "cube" | "crystal" | "chip";
type ShapeDef = {
  kind: Kind;
  /** offset from the laptop's anchor */
  at: [number, number, number];
  size: number;
  /** resting rotation */
  rot: [number, number, number];
  /** seconds after the intro starts */
  delay: number;
  /** dropped from the lighter scene */
  heavy?: boolean;
};

/** Side-by-side layout: arranged around a laptop on the right of the screen. */
const WIDE: ShapeDef[] = [
  { kind: "crystal", at: [2.1, 1.5, -1.4], size: 0.52, rot: [0.2, 0.5, 0.18], delay: 0.15 },
  { kind: "cube", at: [-2.35, 1.2, 0.6], size: 0.36, rot: [0.6, 0.7, 0.2], delay: 0 },
  { kind: "cube", at: [-1.75, -1.3, 1.1], size: 0.3, rot: [0.3, 0.4, 0.7], delay: 0.1 },
  { kind: "cube", at: [-2.85, -2.05, 0.2], size: 0.32, rot: [0.9, 0.2, 0.4], delay: 0.24, heavy: true },
  { kind: "chip", at: [-0.7, 1.8, -0.6], size: 0.1, rot: [0, 0, 0], delay: 0.3 },
  { kind: "chip", at: [2.6, -0.2, -0.4], size: 0.12, rot: [0.4, 0.2, 0.1], delay: 0.36, heavy: true },
  { kind: "cube", at: [3.2, -0.65, -2.4], size: 0.14, rot: [0.5, 0.5, 0.5], delay: 0.42, heavy: true },
];

/** Stacked layout (phones, portrait tablets): fewer pieces, held closer to the laptop. */
const TALL: ShapeDef[] = [
  { kind: "crystal", at: [1.2, 1.2, -1.2], size: 0.34, rot: [0.2, 0.5, 0.18], delay: 0.15 },
  { kind: "cube", at: [-1.35, 1.0, 0.4], size: 0.24, rot: [0.6, 0.7, 0.2], delay: 0 },
  { kind: "cube", at: [-1.15, -0.95, 0.8], size: 0.2, rot: [0.3, 0.4, 0.7], delay: 0.1 },
  { kind: "chip", at: [1.35, -0.65, -0.3], size: 0.09, rot: [0.4, 0.2, 0.1], delay: 0.3 },
];

function createParts(lite: boolean) {
  const glass = lite
    ? new THREE.MeshPhysicalMaterial({ color: "#1b1d23", metalness: 0.35, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.82, envMapIntensity: 1.5 })
    : new THREE.MeshPhysicalMaterial({
        color: "#d9dee7",
        transmission: 1,
        thickness: 0.4,
        roughness: 0.09,
        ior: 1.45,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        attenuationColor: new THREE.Color("#4d5360"),
        attenuationDistance: 1.1,
        envMapIntensity: 1.6,
      });
  const smoke = lite
    ? new THREE.MeshPhysicalMaterial({ color: "#121318", metalness: 0.4, roughness: 0.1, clearcoat: 1, envMapIntensity: 1.6, flatShading: true })
    : new THREE.MeshPhysicalMaterial({
        color: "#8c919c",
        transmission: 1,
        thickness: 1.1,
        roughness: 0.1,
        ior: 1.6,
        clearcoat: 1,
        attenuationColor: new THREE.Color("#0f1116"),
        attenuationDistance: 0.45,
        envMapIntensity: 1.8,
        flatShading: true,
      });
  return {
    glass,
    smoke,
    cube: new RoundedBoxGeometry(1, 1, 1, 2, 0.035),
    crystal: new THREE.OctahedronGeometry(1, 0),
  };
}

function Shape({ def, parts, rigRef, index }: { def: ShapeDef; parts: ReturnType<typeof createParts>; rigRef: RefObject<RigState>; index: number }) {
  const pop = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    const g = pop.current;
    if (!g) return;
    const k = easeOutBack(phase(rigRef.current.t, 0.7 + def.delay, 1.1), 1.4);
    g.scale.setScalar(Math.max(k, 0.0001) * def.size);
    g.rotation.y += delta * (0.12 + index * 0.02);
  });
  const geometry = def.kind === "crystal" ? parts.crystal : parts.cube;
  const material = def.kind === "crystal" ? parts.smoke : parts.glass;
  return (
    <Float speed={1 + index * 0.17} rotationIntensity={0.7} floatIntensity={0.8} floatingRange={[-0.07, 0.07]}>
      <group position={def.at} rotation={def.rot}>
        <group ref={pop} scale={0.0001}>
          <mesh geometry={geometry} material={material} scale={def.kind === "crystal" ? [1, 1.38, 1] : 1}>
            <Edges threshold={20} color="#e8ebf1" transparent opacity={def.kind === "chip" ? 0.9 : 0.55} />
          </mesh>
        </group>
      </group>
    </Float>
  );
}

/** Smoked-glass cubes and crystals floating at different depths around the laptop. */
export function Shapes({ rigRef, lite, wide, anchor }: { rigRef: RefObject<RigState>; lite: boolean; wide: boolean; anchor: [number, number, number] }) {
  const [parts] = useState(() => createParts(lite));
  useEffect(
    () => () => {
      for (const part of Object.values(parts)) part.dispose();
    },
    [parts]
  );
  const defs = (wide ? WIDE : TALL).filter((d) => !(lite && d.heavy));
  return (
    <group position={anchor}>
      {defs.map((def, i) => (
        <Shape key={`${def.kind}-${i}`} def={def} parts={parts} rigRef={rigRef} index={i} />
      ))}
    </group>
  );
}
