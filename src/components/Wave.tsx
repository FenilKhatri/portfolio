"use client";

import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import type { StopId } from "@/stage/score";
import { stageStore, useStage } from "@/stage/store";
import { goToStop } from "./StageHost";

/** How fast the wave crosses the page, in px per ms, and the longest any text waits for it. */
const SPEED = 2.2;
const LONGEST = 380;

/**
 * Text that goes down when the big key takes off and comes up with the wave it sends out when it lands:
 * headline words (.rise) and lines (.bit) follow in the order the wave reaches them. Without 3D it simply fades.
 * It stays in the document either way; moving keyboard focus into hidden text scrolls to it.
 */
export default function Wave({ stops, children, className = "" }: { stops: readonly StopId[]; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = useStage((s) => stops.includes(s.stop) && stops.includes(s.next));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { from } = stageStore.get();
    const parts = [...el.querySelectorAll<HTMLElement>(".rise, .bit")];
    const delays = parts.map((p) => {
      const r = p.getBoundingClientRect();
      // the near edge
      const x = Math.min(Math.max(from.x, r.left), r.right);
      return Math.hypot(x - from.x, r.top + r.height / 2 - from.y) / SPEED;
    });
    // old text makes way a little ahead of the new
    parts.forEach((p, i) => p.style.setProperty("--d", `${Math.round(Math.min(delays[i], LONGEST) * (on ? 1 : 0.35))}ms`));
  }, [on]);

  return (
    <div ref={ref} className={`wave ${className}`} data-on={on} onFocus={() => !on && goToStop(stops[0])}>
      {children}
    </div>
  );
}
