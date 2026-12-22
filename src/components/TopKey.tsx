"use client";

import { useEffect, useRef } from "react";
import { useStage } from "@/stage/store";

/** The key back to the first screen. Light runs round its edge as far as the visitor has come. */
export default function TopKey() {
  const light = useRef<SVGRectElement>(null);
  const away = useStage((s) => s.next !== "top");

  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = 0;
      const all = document.documentElement.scrollHeight - window.innerHeight;
      light.current?.style.setProperty("stroke-dashoffset", String(1 - (all > 0 ? Math.min(window.scrollY / all, 1) : 0)));
    };
    const ask = () => (frame ||= requestAnimationFrame(draw));
    draw();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
    };
  }, []);

  return (
    <a href="#top" aria-label="Back to top" data-on={away} className="top-key cap">
      <svg aria-hidden="true" viewBox="0 0 60 60" className="top-key-light">
        <rect ref={light} x="2" y="2" width="56" height="56" rx="18" pathLength="1" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.35rem]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5.5M5.5 11.5 12 5l6.5 6.5" />
      </svg>
    </a>
  );
}
