"use client";

import { person } from "@/content/site";
import { stage, useStage } from "@/stage/store";

/**
 * What is there before the first scene: one lit key in the dark, exactly where the opening begins.
 * The film's bars and the skip key stay until the page appears. Without 3D the countdown plays on
 * this one key instead, and the page comes out of it.
 */
export default function Curtain() {
  const scene = useStage((s) => s.scene);
  return (
    <div className="curtain" data-nosnippet>
      <div aria-hidden="true" className="curtain-dark" />
      <div aria-hidden="true" className="curtain-key">
        <span>3</span>
        <span>2</span>
        <span>1</span>
      </div>
      <div aria-hidden="true" className="curtain-bar top-0" />
      <div className="curtain-bar bottom-0 flex items-center justify-between px-(--pad) text-[0.9375rem]">
        <span className="key-type">{person.name}</span>
        <button type="button" onClick={stage.skip} disabled={scene !== "opening"} className="cap min-h-9 px-3.5 text-[0.9375rem] [--travel:0.2rem]">
          Skip
        </button>
      </div>
      <p role="status" className="sr-only">
        {scene === "curtain" ? "Loading" : ""}
      </p>
    </div>
  );
}
