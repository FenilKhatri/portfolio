"use client";

import { useState } from "react";
import type { CSSProperties } from "react";
import type { StopId } from "@/stage/score";
import { useStage } from "@/stage/store";

/**
 * What browsers without 3D get: stills of the same scenes, taken from the stage itself.
 * Each comes wide and tall, at dusk and by day.
 */

/** The point that stays put when a still is cropped: its subject's middle, wide and tall. */
const middle: Partial<Record<StopId, [wide: string, tall: string]>> = {
  top: ["67% 73.5%", "50% 57%"],
  intro: ["74% 43%", "50% 25%"],
  interface: ["33% 52%", "50% 26%"],
  about: ["33% 52%", "50% 26%"],
  contact: ["50% 71.5%", "50% 52%"],
};
const beside: [string, string] = ["67% 52%", "50% 26%"];

function Scene({ id, light, alt, shown }: { id: StopId; light: "dusk" | "day"; alt: string; shown: boolean }) {
  const [wide, tall] = middle[id] ?? beside;
  return (
    <picture className="still" style={{ "--wide": wide, "--tall": tall, opacity: shown ? 1 : 0 } as CSSProperties}>
      <source media="(min-aspect-ratio: 1/1)" srcSet={`/stage/still/${id}-wide-${light}.webp`} />
      <img src={`/stage/still/${id}-tall-${light}.webp`} alt={shown ? alt : ""} decoding="async" loading={id === "top" ? "eager" : "lazy"} />
    </picture>
  );
}

/** The still for one stop, on screen `during` the stops it stands for. */
export function Still({ id, during, alt = "" }: { id: StopId; during: readonly StopId[]; alt?: string }) {
  const mode = useStage((s) => s.mode);
  const lights = useStage((s) => s.lights);
  const here = useStage((s) => during.includes(s.stop));
  // the daylight pictures are only worth loading once somebody switches the lights on
  const [lit, setLit] = useState(false);
  if (lights && !lit) setLit(true);
  if (mode !== "flat") return null;
  return (
    <>
      <Scene id={id} light="dusk" alt={alt} shown={here && !lights} />
      {lit && <Scene id={id} light="day" alt={alt} shown={here && lights} />}
    </>
  );
}

/** Makes the key in a still pressable. */
export function FlatKey({ label, onPress }: { label: string; onPress: () => void }) {
  const mode = useStage((s) => s.mode);
  if (mode !== "flat") return null;
  return <button type="button" onClick={onPress} aria-label={label} className="absolute inset-0 m-auto size-[min(24vmax,34svh)] cursor-pointer rounded-[24%]" />;
}
