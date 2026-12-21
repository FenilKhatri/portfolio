"use client";

import { useSyncExternalStore } from "react";

/** True while the media query matches. Server render and first paint assume `fallback`. */
export function useMedia(query: string, fallback = true) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => fallback
  );
}

/** Large screens (≥1024px), where the scroll-driven stacking effects run. */
export const useIsDesktop = () => useMedia("(min-width: 1024px)");

/** Mouse or trackpad, as opposed to a touch screen. */
export const useFinePointer = () => useMedia("(pointer: fine)");
