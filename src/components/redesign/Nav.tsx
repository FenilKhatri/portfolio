"use client";

import { motion, useReducedMotion } from "framer-motion";

const links = [
  { href: "#work", label: "Work" },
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
      className="fixed inset-x-0 top-0 z-50 mix-blend-difference"
    >
      <div className="mx-auto flex max-w-350 items-center justify-between gap-6 px-5 py-5 sm:px-10">
        <a href="#home" className="font-display text-2xl text-white">FK<span className="text-accent">.</span></a>
        <nav aria-label="Primary" className="flex gap-5 font-mono text-[11px] uppercase tracking-[0.16em] text-white sm:gap-8 sm:text-xs">
          {links.map((l, i) => (
            <a key={l.href} href={l.href} className="hover:opacity-60">
              <span className="hidden sm:inline">[0{i + 1}] </span>{l.label}
            </a>
          ))}
        </nav>
        <span className="hidden items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-white lg:flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" /> Open to full-time roles
        </span>
      </div>
    </motion.header>
  );
}
