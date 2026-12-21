"use client";

import { motion, useMotionTemplate, useMotionValue, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import type { PointerEvent } from "react";
import { Clock } from "./Chrome";

const links = [
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "principles", label: "Approach" },
  { id: "skills", label: "Skills" },
  { id: "experience", label: "Experience" },
  { id: "contact", label: "Contact" },
];

/** Apple-style liquid glass capsule with a sliding active pill and a cursor-following sheen. */
export default function Nav() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState<string>("");
  const [scrolled, setScrolled] = useState(false);
  const mx = useMotionValue(50);
  const my = useMotionValue(0);
  const sheen = useMotionTemplate`radial-gradient(180px circle at ${mx}% ${my}%, rgba(255,255,255,0.18), transparent 70%)`;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" }
    );
    ["home", ...links.map((l) => l.id)].forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => { window.removeEventListener("scroll", onScroll); io.disconnect(); };
  }, []);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 100);
    my.set(((e.clientY - r.top) / r.height) * 100);
  };

  return (
    <motion.header
      initial={reduce ? false : { y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.9, delay: 1.6, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-4"
    >
      <motion.div
        onPointerMove={move}
        style={{ maxWidth: scrolled ? "55rem" : "var(--page-max)" }}
        className="glass relative flex w-full items-center justify-between gap-3 rounded-full py-2 pr-2 pl-2.5 transition-[max-width] duration-600 ease-[cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* specular sheen that follows the cursor */}
        <motion.span aria-hidden="true" style={{ background: sheen }} className="pointer-events-none absolute inset-0 rounded-full" />

        <a href="#home" className="relative flex shrink-0 items-center gap-3 whitespace-nowrap rounded-full pr-3 text-[0.875rem] font-medium tracking-tight text-white">
          <span className="glass-chip grid h-9 w-9 place-items-center rounded-full font-mono text-[0.6875rem]">FK</span>
          <span className="hidden sm:inline">Fenil Khatri</span>
        </a>

        <nav aria-label="Primary" className="relative hidden items-center md:flex">
          {links.map((l) => (
            <a key={l.id} href={`#${l.id}`} className={`relative whitespace-nowrap rounded-full px-4 py-2 text-[0.8125rem] transition-colors ${active === l.id ? "text-white" : "text-white/65 hover:text-white"}`}>
              {active === l.id && (
                <motion.span layoutId="nav-pill" className="glass-chip absolute inset-0 rounded-full" transition={{ type: "spring", stiffness: 380, damping: 32 }} />
              )}
              <span className="relative">{l.label}</span>
            </a>
          ))}
        </nav>

        <div className="relative flex items-center gap-2">
          <span className="hidden px-2 font-mono text-[0.6875rem] uppercase tracking-widest text-white/55 lg:inline"><Clock /></span>
          <button
            onClick={() => window.dispatchEvent(new Event("open-command-menu"))}
            className="glass-chip flex min-h-10 items-center gap-2 rounded-full px-4 font-mono text-[0.6875rem] uppercase tracking-widest text-white transition hover:bg-white/15"
            aria-label="Open command menu"
          >
            <span>Menu</span>
            {/* the shortcut only means something with a keyboard */}
            <kbd className="hidden rounded border border-white/25 px-1.5 py-0.5 text-[0.625rem] [@media(pointer:fine)]:inline">⌘K</kbd>
          </button>
        </div>
      </motion.div>
    </motion.header>
  );
}
