/**
 * How much of the hero's 3D scene a device gets.
 * full   — every object, glass refraction, sharper rendering
 * lite   — fewer objects, no glass refraction (phones, tablets, low-power machines)
 * static — no WebGL at all: the pre-rendered still of the same scene
 */
export type Quality = "full" | "lite" | "static";

export type DeviceInfo = {
  reducedMotion: boolean;
  webgl: boolean;
  /** viewport width in CSS px */
  width: number;
  /** navigator.hardwareConcurrency, when the browser reports it */
  cores?: number;
  /** navigator.deviceMemory in GB, when the browser reports it */
  memory?: number;
  /** the visitor turned on a data saver */
  saveData?: boolean;
};

/** Below this width the hero stacks and runs the lite scene. */
export const DESKTOP_MIN_WIDTH = 1024;

export function pickQuality({ reducedMotion, webgl, width, cores, memory, saveData }: DeviceInfo): Quality {
  if (reducedMotion || !webgl || saveData) return "static";
  if (width < DESKTOP_MIN_WIDTH) return "lite";
  if (cores !== undefined && cores <= 4) return "lite";
  if (memory !== undefined && memory <= 4) return "lite";
  return "full";
}

type NavigatorExtras = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    // free the probe context right away; browsers cap how many can be alive
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

let cached: Quality | null = null;
/** The current browser's tier, worked out once per page load. Browser only. */
export const currentQuality = (): Quality => (cached ??= detectQuality());

/** Reads the current browser. Call only in the browser. */
export function detectQuality(): Quality {
  const nav = navigator as NavigatorExtras;
  return pickQuality({
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    webgl: hasWebGL(),
    width: window.innerWidth,
    cores: nav.hardwareConcurrency || undefined,
    memory: nav.deviceMemory,
    saveData: nav.connection?.saveData,
  });
}
