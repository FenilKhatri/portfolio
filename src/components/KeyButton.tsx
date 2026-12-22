"use client";

import { useImperativeHandle, useRef } from "react";
import type { PointerEvent, Ref } from "react";
import { person } from "@/content/site";
import type { StopId } from "@/stage/score";
import { stage, useStage } from "@/stage/store";
import { goToStop, nextStop } from "./StageHost";

export type KeyPlace = { place: (box: { x: number; y: number; size: number; shown: boolean }) => void };

/** What a screen reader hears; the 3D key's printed label is only for eyes. */
const names: Partial<Record<StopId, string>> = {
  intro: "Next: see the first product",
  travelbharat: "Press Publish",
  eldernest: "Press Book care",
  freshmart: "Press Place order",
  about: "Open my résumé (PDF, new tab)",
  contact: `Email me at ${person.email}`,
};

/**
 * The real control on top of the 3D key. The stage moves it to wherever the key is on screen, so the
 * key can be clicked, tapped, focused and pressed from a keyboard like any other button or link.
 */
export default function KeyButton({ ref }: { ref: Ref<KeyPlace> }) {
  const el = useRef<HTMLElement>(null);
  const stop = useStage((s) => s.stop);
  const lights = useStage((s) => s.lights);
  const mode = useStage((s) => s.mode);

  useImperativeHandle(ref, () => ({
    place({ x, y, size, shown }) {
      const s = el.current?.style;
      if (!s) return;
      s.visibility = shown ? "visible" : "hidden";
      if (!shown) return;
      s.width = s.height = `${size.toFixed(1)}px`;
      s.transform = `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px, 0)`;
    },
  }));

  const common = {
    className: "the-key",
    style: { visibility: "hidden" } as const,
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      // the key drops away from under the pointer; keep hearing about it
      e.currentTarget.setPointerCapture(e.pointerId);
      stage.press();
      if (e.pointerType === "touch") navigator.vibrate?.(8);
    },
    onPointerUp: () => stage.release(),
    onPointerCancel: () => stage.release(),
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      stage.attend(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
    },
    onPointerLeave: () => stage.attend(0, 0),
    onDragStart: (e: { preventDefault: () => void }) => e.preventDefault(),
  };

  if (mode !== "live") return null;

  if (stop === "contact" || stop === "about") {
    const resume = stop === "about";
    return (
      <a
        {...common}
        ref={(n) => void (el.current = n)}
        href={resume ? person.resume : `mailto:${person.email}`}
        target={resume ? "_blank" : undefined}
        rel={resume ? "noreferrer" : undefined}
        aria-label={names[stop]}
        onClick={(e) => e.detail === 0 && stage.tap()}
      />
    );
  }
  return (
    <button
      {...common}
      ref={(n) => void (el.current = n)}
      type="button"
      aria-label={stop === "top" ? (lights ? "Switch the lights off" : "Press to switch the lights on") : (names[stop] ?? "Press the key")}
      onClick={(e) => {
        // a click without a pointer came from a keyboard or a screen reader
        if (e.detail === 0) stage.tap();
        if (stop === "intro") goToStop(nextStop(stop));
      }}
    />
  );
}
