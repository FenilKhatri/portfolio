"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { clamp01, easeInOutCubic, easeOutBack, easeOutCubic, phase } from "./ease";
import { LAPTOP_ROWS, layoutKeys } from "./keyboard";
import type { RigState } from "./Rig";
import { caretAt, cycleLength } from "./typing";
import { createCodeScreen, lineLengths } from "./codeScreen";
import type { CodeScreen } from "./codeScreen";

/** Laptop size in scene units. Its origin is the middle of the base's underside. */
export const LAPTOP = { W: 2.6, D: 1.78, BASE_H: 0.085, LID_H: 1.7, LID_T: 0.045 };
const { W, D, BASE_H, LID_H, LID_T } = LAPTOP;

const LID_OPEN = -0.26; // leaning back past vertical
const LID_CLOSED = Math.PI / 2 - 0.03; // a hair open, so the keys never show through the screen
/** Share of the hero's scroll by which the lid is fully shut. */
const SHUT_BY = 0.32;
const TYPE_CPS = 46;
const TYPE_PAUSE = 7; // characters' worth of time at each line end
const TYPE_HOLD = 8; // seconds the finished file stays up before it types again
const TYPE_AT = 2.15; // seconds into the intro

const KEY_W = W * 0.84;
const KEY_DEPTHS = [0.085, 0.125, 0.125, 0.125, 0.125, 0.125];
const KEY_Z = -D * 0.14; // keyboard sits toward the hinge
const keys = layoutKeys(LAPTOP_ROWS, KEY_W, KEY_DEPTHS, 0.02);
const keyboardDepth = KEY_DEPTHS.reduce((a, b) => a + b, 0) + 0.02 * (KEY_DEPTHS.length - 1);
const TYPE_CYCLE = cycleLength(lineLengths, TYPE_CPS, TYPE_PAUSE, TYPE_HOLD);

function createParts() {
  const aluminium = new THREE.MeshPhysicalMaterial({
    color: "#35363c",
    metalness: 0.78,
    roughness: 0.3,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
    envMapIntensity: 1.25,
  });
  return {
    aluminium,
    base: new RoundedBoxGeometry(W, BASE_H, D, 3, 0.035),
    lid: new RoundedBoxGeometry(W, LID_H, LID_T, 3, 0.03),
    well: new RoundedBoxGeometry(KEY_W + 0.09, 0.004, keyboardDepth + 0.08, 2, 0.002),
    pad: new RoundedBoxGeometry(1.02, 0.004, 0.5, 2, 0.0019),
    key: new RoundedBoxGeometry(1, 1, 1, 2, 0.16),
    grille: new RoundedBoxGeometry(0.11, 0.003, keyboardDepth, 2, 0.0014),
    panel: new THREE.PlaneGeometry(W - 0.05, LID_H - 0.05),
    display: new THREE.PlaneGeometry(W - 0.17, (W - 0.17) / 1.6),
    hinge: new THREE.CylinderGeometry(0.034, 0.034, W * 0.8, 20),
    wellMat: new THREE.MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.75, metalness: 0.2 }),
    keyMat: new THREE.MeshStandardMaterial({ color: "#1c1c20", roughness: 0.5, metalness: 0.2, envMapIntensity: 0.8 }),
    padMat: new THREE.MeshPhysicalMaterial({ color: "#2f3035", metalness: 0.6, roughness: 0.22, clearcoat: 0.6, envMapIntensity: 1 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#030304", roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 }),
    hingeMat: new THREE.MeshStandardMaterial({ color: "#121215", roughness: 0.4, metalness: 0.8 }),
  };
}

/** A space-black laptop built from primitives. Its lid opens after the intro and the screen types out code. */
export function Laptop({ rigRef }: { rigRef: RefObject<RigState> }) {
  const [parts] = useState(createParts);
  const [screen] = useState(createCodeScreen);
  const display = useRef<THREE.Mesh>(null);
  const lid = useRef<THREE.Group>(null);
  const keyMesh = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.PointLight>(null);
  const shut = useRef(0);

  useLayoutEffect(() => {
    const mesh = keyMesh.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    keys.forEach((k, i) => {
      m.makeScale(k.w, 0.016, k.d);
      m.setPosition(k.x, BASE_H + 0.0085, KEY_Z + k.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(
    () => () => {
      for (const part of Object.values(parts)) part.dispose();
      screen.uniforms.map.value.dispose();
      screen.dispose();
    },
    [parts, screen]
  );

  useFrame((_, delta) => {
    const { t, scroll } = rigRef.current;
    const opened = easeOutBack(phase(t, 0.45, 1.55), 1.05);
    // scrolling down shuts the lid; scrolling back up opens it again (damped, so it follows the scroll smoothly)
    shut.current = THREE.MathUtils.damp(shut.current, easeInOutCubic(clamp01(scroll / SHUT_BY)), 7, Math.min(delta, 0.05));
    if (lid.current) lid.current.rotation.x = LID_CLOSED + (LID_OPEN - LID_CLOSED) * opened * (1 - shut.current);

    const power = easeOutCubic(phase(t, 1.5, 0.6));
    const typed = t < TYPE_AT ? -1 : (t - TYPE_AT) % TYPE_CYCLE;
    const caret = caretAt(typed, lineLengths, TYPE_CPS, TYPE_PAUSE);
    const mat = display.current?.material as CodeScreen | undefined;
    if (!mat) return;
    const u = mat.uniforms;
    u.uPower.value = power;
    u.uLine.value = caret.line;
    u.uCol.value = caret.col;
    u.uBlink.value = caret.done ? 1 : 0;
    u.uTime.value = t;
    if (glow.current) glow.current.intensity = power * 2.6 * (1 - shut.current);
  });

  return (
    <group>
      <mesh geometry={parts.base} material={parts.aluminium} position={[0, BASE_H / 2, 0]} />
      <mesh geometry={parts.well} material={parts.wellMat} position={[0, BASE_H + 0.001, KEY_Z]} />
      <instancedMesh ref={keyMesh} args={[parts.key, parts.keyMat, keys.length]} frustumCulled={false} />
      {[-1, 1].map((side) => (
        <mesh key={side} geometry={parts.grille} material={parts.wellMat} position={[side * (KEY_W / 2 + 0.115), BASE_H + 0.001, KEY_Z]} />
      ))}
      <mesh geometry={parts.pad} material={parts.padMat} position={[0, BASE_H + 0.001, D * 0.3]} />
      <mesh geometry={parts.hinge} material={parts.hingeMat} position={[0, BASE_H + 0.012, -D / 2 + 0.035]} rotation={[0, 0, Math.PI / 2]} />

      {/* the lid pivots on the hinge; at rotation 0 it stands upright with the screen facing forward */}
      <group ref={lid} position={[0, BASE_H + 0.012, -D / 2 + 0.035]} rotation={[LID_CLOSED, 0, 0]}>
        <mesh geometry={parts.lid} material={parts.aluminium} position={[0, LID_H / 2, -LID_T / 2]} />
        <mesh geometry={parts.panel} material={parts.glass} position={[0, LID_H / 2, 0.0015]} />
        <mesh ref={display} geometry={parts.display} material={screen} position={[0, LID_H / 2 + 0.016, 0.003]} />
        <pointLight ref={glow} position={[0, LID_H * 0.45, 0.7]} color="#aebdff" intensity={0} distance={3.4} decay={2} />
      </group>
    </group>
  );
}
