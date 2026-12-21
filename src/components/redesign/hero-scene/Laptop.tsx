"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import * as THREE from "three";
import { createCodeScreen, lineLengths } from "./codeScreen";
import type { CodeScreen } from "./codeScreen";
import { clamp01, easeInOutCubic, easeOutBack, easeOutCubic, phase } from "./ease";
import { LAPTOP, LaptopModel, LID_CLOSED, LID_OPEN } from "./LaptopModel";
import type { RigState } from "./Rig";
import { caretAt, cycleLength } from "./typing";

export { LAPTOP };

/** Share of the hero's scroll by which the lid is fully shut. */
const SHUT_BY = 0.32;
const TYPE_CPS = 46;
const TYPE_PAUSE = 7; // characters' worth of time at each line end
const TYPE_HOLD = 8; // seconds the finished file stays up before it types again
const TYPE_AT = 2.15; // seconds into the intro
const TYPE_CYCLE = cycleLength(lineLengths, TYPE_CPS, TYPE_PAUSE, TYPE_HOLD);

/** The hero's laptop: its lid opens after the intro, the screen types out code, and it shuts as you scroll away. */
export function Laptop({ rigRef }: { rigRef: RefObject<RigState> }) {
  const [screen] = useState(createCodeScreen);
  const display = useRef<THREE.Mesh>(null);
  const lid = useRef<THREE.Group>(null);
  const glow = useRef<THREE.PointLight>(null);
  const shut = useRef(0);

  useEffect(
    () => () => {
      screen.uniforms.map.value.dispose();
      screen.dispose();
    },
    [screen]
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

  return <LaptopModel screen={screen} lidRef={lid} displayRef={display} glowRef={glow} />;
}
