import type { ReactNode } from "react";
import type { StopId } from "@/stage/score";

/** Scrolling before the first stop, in screens: the panel is already in place when the key sets off for it. */
const LEAD = 0.55;
/** After the last stop it waits until the key has left again. The next section starts half a screen before that (see .pinned). */
const TAIL = 0.75;

/**
 * A section that holds still while the stage works through its stops. Neighbouring sections overlap,
 * so one panel hands over to the next in the same place and text only ever changes with the wave.
 * The markers tell the stage at which scroll position each stop is centred; the first is the link target.
 */
export default function Pinned({
  id,
  labelledBy,
  stops,
  side,
  step = 0,
  children,
}: {
  id: string;
  labelledBy: string;
  stops: readonly StopId[];
  side: "left" | "right";
  /** scrolling between two stops, in screens */
  step?: number;
  children: ReactNode;
}) {
  const screens = LEAD + (stops.length - 1) * step + TAIL;
  return (
    <section aria-labelledby={labelledBy} className="pinned" style={{ height: `${screens * 100}svh` }}>
      {stops.map((s, i) => (
        <span key={s} id={i === 0 ? id : undefined} data-stop={s} className="absolute left-0 scroll-mt-[50svh]" style={{ top: `${(0.5 + LEAD + i * step) * 100}svh` }} />
      ))}
      <div className="panel" data-panel={stops.join(" ")} data-side={side}>
        {children}
      </div>
    </section>
  );
}
