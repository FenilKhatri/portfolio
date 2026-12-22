import { useSyncExternalStore } from "react";
import type { StopId } from "./score.ts";

/** What the 3D stage tells the page. The page never imports the stage itself, only this. */
export type StageState = {
  /** pending: not loaded yet. live: 3D is running. flat: no 3D here, the page stands on its own. */
  mode: "pending" | "live" | "flat";
  /** curtain: dark, still loading. opening: the film plays. open: the page is there. */
  scene: "curtain" | "opening" | "open";
  /** the stop the key is at, whose text is showing */
  stop: StopId;
  /** the stop it is on its way to; the same as `stop` while it rests */
  next: StopId;
  /** where on screen the key last landed or took off, so text can come and go with the wave */
  from: { x: number; y: number };
  /** how many steps of the current product's story have happened */
  step: number;
  lights: boolean;
};

let state: StageState = { mode: "pending", scene: "curtain", stop: "top", next: "top", from: { x: 0, y: 0 }, step: 0, lights: false };
const listeners = new Set<() => void>();

export const stageStore = {
  get: () => state,
  set(next: Partial<StageState>) {
    state = { ...state, ...next };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

const initial = state;

/** Reads one value, and re-renders only when that value changes. */
export function useStage<T extends string | number | boolean | object>(pick: (s: StageState) => T): T {
  return useSyncExternalStore(
    stageStore.subscribe,
    () => pick(state),
    () => pick(initial)
  );
}

/** What the page can ask of the stage. Safe to call before it has loaded, and when it never will. */
export type StageHandle = {
  press: () => void;
  release: () => void;
  tap: () => void;
  attend: (x: number, y: number) => void;
  lights: (on: boolean, from?: { x: number; y: number }) => void;
  skip: () => void;
};

let handle: StageHandle | null = null;
export const connectStage = (h: StageHandle | null) => void (handle = h);
export const stage = {
  press: () => handle?.press(),
  release: () => handle?.release(),
  tap: () => handle?.tap(),
  attend: (x: number, y: number) => handle?.attend(x, y),
  /** Cuts the opening short. */
  skip: () => handle?.skip(),
  /** Switches the lights, on the board if there is one, and always on the page. */
  lights(on: boolean, from?: { x: number; y: number }) {
    handle?.lights(on, from);
    setLights(on);
  },
};

export function setLights(on: boolean) {
  document.documentElement.dataset.lights = on ? "on" : "off";
  // the browser's own bars take the colour of the sky
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? "#b4c2f5" : "#0b1040");
  stageStore.set({ lights: on });
}

export function setScene(scene: StageState["scene"]) {
  document.documentElement.dataset.scene = scene;
  stageStore.set({ scene });
}
