"use client";

import { useEffect, useRef } from "react";
import { film, usePage } from "@/swarm/store";

/** The dark before there is anything to see: a ring and a number that counts to 100. Then the dots of the ring become him. */
export default function Curtain() {
  const scene = usePage((s) => s.scene);
  const number = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    film.onCount((share) => {
      const n = number.current;
      if (!n) return;
      n.textContent = String(Math.round(share * 100));
      n.parentElement!.style.setProperty("--count", share.toFixed(3));
      if (share >= 1) n.parentElement!.dataset.full = "true";
    });
    return () => film.onCount(null);
  }, []);

  return (
    <div className="curtain" data-nosnippet>
      <div aria-hidden="true" className="counter">
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="49.4" pathLength="1" />
        </svg>
        <span ref={number} className="display">
          0
        </span>
      </div>
      <button type="button" onClick={film.skip} disabled={scene === "open"} className="chip">
        Skip
      </button>
      <p role="status" className="sr-only">
        {scene === "curtain" ? "Loading" : ""}
      </p>
    </div>
  );
}
