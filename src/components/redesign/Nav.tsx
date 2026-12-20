"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Clock } from "./Chrome";

const links = [
  { href: "#work", label: "Work" },
  { href: "#principles", label: "Approach" },
  { href: "#experience", label: "Experience" },
  { href: "#contact", label: "Contact" },
];

export default function Nav() {
  const reduce = useReducedMotion();
  return (
    <motion.header
      initial={reduce ? false : { y: -40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, delay: 1.6, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-x-0 top-0 z-50"
    >
      <div className="mx-auto flex max-w-350 items-center justify-between gap-4 px-5 py-4 sm:px-10">
        <a href="#home" className="flex items-center gap-3 text-[15px] font-medium tracking-tight text-white mix-blend-difference">
          <span className="grid h-8 w-8 place-items-center rounded-full border border-white/30 font-mono text-[11px]">FK</span>
          <span className="hidden sm:inline">Fenil Khatri</span>
        </a>
        <nav aria-label="Primary" className="hidden items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1 backdrop-blur-md md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-4 py-2 text-[13px] text-[#d6d2cb] transition hover:bg-white/10 hover:text-white">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-[11px] uppercase tracking-widest text-[#a9a6a0] lg:inline"><Clock /></span>
          <button
            onClick={() => window.dispatchEvent(new Event("open-command-menu"))}
            className="flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-black/40 px-4 font-mono text-[11px] uppercase tracking-widest text-white backdrop-blur-md hover:border-white/40"
            aria-label="Open command menu"
          >
            <span className="hidden sm:inline">Menu</span>
            <kbd className="rounded border border-white/20 px-1.5 py-0.5 text-[10px]">⌘K</kbd>
          </button>
        </div>
      </div>
    </motion.header>
  );
}
