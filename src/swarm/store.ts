import { useSyncExternalStore } from "react";
import type { SectionId } from "@/content/site";

/** What the page and the drawing behind it tell each other. */
export type State = {
  /** pending: not drawn yet. live: the drawing is running. flat: it can't run here, and CSS shows the page. */
  mode: "pending" | "live" | "flat";
  /** curtain: still loading. film: the opening plays. open: the page is there. */
  scene: "curtain" | "film" | "open";
  /** the section being read */
  here: SectionId | "top";
  /** the visitor wants to see him as dots */
  dots: boolean;
};

const initial: State = { mode: "pending", scene: "curtain", here: "top", dots: false };
let state = initial;
const listeners = new Set<() => void>();

export const store = {
  get: () => state,
  set(next: Partial<State>) {
    if (Object.entries(next).every(([k, v]) => state[k as keyof State] === v)) return;
    state = { ...state, ...next };
    const root = document.documentElement.dataset;
    root.mode = state.mode;
    root.scene = state.scene;
    root.here = state.here;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
};

/** Reads one value, and renders again only when that value changes. */
export function usePage<T extends string | number | boolean>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => pick(state),
    () => pick(initial)
  );
}

/** The opening: hurry it up, and hear how far the counter is. Safe to call when there is none. */
let cut: (() => void) | null = null;
let counter: ((share: number) => void) | null = null;
export const film = {
  skip: () => cut?.(),
  onSkip: (act: (() => void) | null) => void (cut = act),
  count: (share: number) => counter?.(share),
  onCount: (act: ((share: number) => void) | null) => void (counter = act),
};
