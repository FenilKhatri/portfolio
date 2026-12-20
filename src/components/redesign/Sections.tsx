"use client";

import { motion, useReducedMotion } from "framer-motion";
import { jobs, stackGroups, ticker } from "@/data/redesign";
import { contact } from "@/data/contact";
import { MaskLines, Reveal } from "./Reveal";

export function Ticker() {
  const reduce = useReducedMotion();
  const row = [...ticker, ...ticker];
  return (
    <div aria-hidden="true" className="overflow-hidden border-y border-white/10 py-5">
      <motion.div
        className="font-display flex w-max gap-10 text-3xl uppercase text-[#8e8b86] sm:text-4xl"
        animate={reduce ? undefined : { x: ["0%", "-50%"] }}
        transition={{ duration: 38, ease: "linear", repeat: Infinity }}
      >
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-10">
            {t}<span className="text-accent">✕</span>
          </span>
        ))}
      </motion.div>
    </div>
  );
}

export function Experience() {
  return (
    <section id="experience" className="mx-auto flex max-w-350 flex-col gap-12 px-5 pt-36 pb-10 sm:px-10 lg:pt-44">
      <h2 className="font-display text-[18vw] leading-[0.88] uppercase sm:text-[12vw] lg:text-[140px]">
        <MaskLines lines={["Where I've", <span key="s" className="text-accent">shipped</span>]} />
      </h2>
      <ol className="border-t border-white/15">
        {jobs.map((j, i) => (
          <li key={j.org} className="border-b border-white/15">
            <Reveal delay={i * 0.06} y={30} className="grid gap-3 py-7 md:grid-cols-[1.1fr_1.4fr_auto] md:items-baseline md:gap-8">
              <span className="font-display text-3xl uppercase leading-none sm:text-4xl">{j.org}</span>
              <span className="text-[15px] leading-relaxed text-[#a9a6a0]">{j.what}</span>
              <span className={`font-mono text-xs uppercase tracking-widest ${j.current ? "text-accent" : "text-[#a9a6a0]"}`}>{j.when}</span>
            </Reveal>
          </li>
        ))}
      </ol>
      <Reveal className="font-mono text-xs uppercase tracking-widest text-[#8e8b86]">
        B.E. · S. P. B. Patel Engineering College · 2022 — 2026
      </Reveal>
    </section>
  );
}

export function Stack() {
  return (
    <section className="mx-auto max-w-350 px-5 pt-28 pb-10 sm:px-10">
      <div className="grid gap-px border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
        {stackGroups.map((g, i) => (
          <Reveal key={g.label} delay={i * 0.08} y={40} className="flex h-full flex-col gap-5 bg-[#0b0b0b] p-7">
            <span className="font-mono text-xs uppercase tracking-[0.16em] text-accent">{g.label}</span>
            <ul className="flex flex-col gap-2 text-lg text-[#d6d2cb]">
              {g.items.map((it) => <li key={it}>{it}</li>)}
            </ul>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Contact() {
  return (
    <section id="contact" className="mx-auto flex max-w-350 flex-col gap-10 px-5 pt-40 pb-14 sm:px-10 lg:pt-52">
      <Reveal className="font-mono text-xs uppercase tracking-[0.16em] text-[#a9a6a0]">[03] Contact</Reveal>
      <h2 className="font-display text-[19vw] leading-[0.85] uppercase lg:text-[220px]">
        <MaskLines lines={["Let's build", <span key="s" className="text-accent">something.</span>]} />
      </h2>
      <Reveal className="flex flex-col gap-6 border-t border-white/15 pt-8 md:flex-row md:items-center md:justify-between">
        <a href={`mailto:${contact.email}`} className="break-all text-2xl font-medium hover:text-accent sm:text-4xl">{contact.email} ↗</a>
        <nav aria-label="Social" className="flex flex-wrap gap-7 font-mono text-xs uppercase tracking-[0.16em]">
          <a href={contact.github} target="_blank" rel="noreferrer" className="hover:text-accent">GitHub</a>
          <a href={contact.linkedin} target="_blank" rel="noreferrer" className="hover:text-accent">LinkedIn</a>
          <a href="https://instagram.com/fenil_khatri_913" target="_blank" rel="noreferrer" className="hover:text-accent">Instagram</a>
        </nav>
      </Reveal>
      <footer className="mt-10 flex flex-wrap justify-between gap-4 font-mono text-[11px] uppercase tracking-widest text-[#7e7b76]">
        <span>© {new Date().getFullYear()} Fenil Khatri</span>
        <span>Next.js · Three.js · Framer Motion</span>
      </footer>
    </section>
  );
}
