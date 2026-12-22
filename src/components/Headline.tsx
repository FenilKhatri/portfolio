"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties, ElementType } from "react";

/** Splits into letters but keeps "tt" together, so the two can share one crossbar. */
const pieces = (word: string) => word.match(/tt|./gu) ?? [];

/** At this spacing the crossbars of a double t miss each other by a hair; close the gap. */
const glyph = (piece: string) =>
  piece === "tt" ? (
    <>
      t<span className="-ml-[0.022em]">t</span>
    </>
  ) : (
    piece
  );

/**
 * A headline that behaves like the board: letters give way under the pointer, and when the visitor
 * presses the big key its wave runs through them, nearest first.
 */
export default function Headline({ as: Tag = "h2", lines, id, className = "" }: { as?: ElementType; lines: readonly string[]; id?: string; className?: string }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onStrike = (e: Event) => {
      const at = (e as CustomEvent<{ x: number; y: number }>).detail;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const letters = [...el.querySelectorAll<HTMLElement>(".letter")];
      const boxes = letters.map((l) => l.getBoundingClientRect());
      letters.forEach((letter, i) => {
        const r = boxes[i];
        const d = Math.hypot(r.left + r.width / 2 - at.x, r.top + r.height / 2 - at.y);
        const force = Math.max(0.25, 1 - d / 1500);
        letter.animate(
          [
            { transform: "none", easing: "ease-out" },
            { transform: `translateY(${0.05 * force}em) scale(${1 + 0.07 * force}, ${1 - 0.26 * force})`, offset: 0.28, easing: "ease-in-out" },
            { transform: `translateY(${-0.05 * force}em) scale(${1 - 0.02 * force}, ${1 + 0.07 * force})`, offset: 0.6, easing: "ease-in-out" },
            { transform: "none" },
          ],
          { duration: 520, delay: Math.min(d / 2, 500) }
        );
      });
    };
    window.addEventListener("strike", onStrike);
    return () => window.removeEventListener("strike", onStrike);
  }, []);

  const text = lines.join(" ");
  let n = 0;
  return (
    <Tag ref={ref} id={id} className={`display ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {lines.map((line, i) => (
          <span key={line} className="wide:block">
            {line.split(" ").map((word, w) => (
              <span key={w}>
                {w > 0 && " "}
                <span className="rise inline-block whitespace-nowrap" style={{ "--n": n++ } as CSSProperties}>
                  {pieces(word).map((p, k) => (
                    <span key={k} className="letter">
                      {glyph(p)}
                    </span>
                  ))}
                </span>
              </span>
            ))}
            {i < lines.length - 1 && " "}
          </span>
        ))}
      </span>
    </Tag>
  );
}
