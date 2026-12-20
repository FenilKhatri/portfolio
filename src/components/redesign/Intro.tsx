"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

/** Opening curtain: a quick 0→100 count, then the panel slides away. */
export default function Intro() {
  const reduce = useReducedMotion();
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const startAt = performance.now();
    let raf = 0;
    const tick = () => {
      const p = reduce ? 1 : Math.min((performance.now() - startAt) / 1300, 1);
      setCount(Math.round(p * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setDone(true), reduce ? 0 : 200);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduce]);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          key="intro"
          className="fixed inset-0 z-100 flex items-end justify-between bg-[#0b0b0b] px-6 pb-8 sm:px-10 sm:pb-10"
          exit={{ y: "-100%" }}
          transition={{ duration: 0.9, ease: [0.76, 0, 0.24, 1] }}
        >
          <span className="flex flex-col gap-1 font-mono text-xs uppercase tracking-[0.2em] text-[#a9a6a0]"><span className="text-[#f2efea]">Fenil Khatri</span>Full-stack engineer</span>
          <span className="font-display text-[22vw] leading-[0.8] text-[#f2efea] sm:text-[14vw]">
            {String(count).padStart(3, "0")}
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
