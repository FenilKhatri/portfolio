"use client";

import Image from "next/image";
import { motion, MotionValue, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { showcase } from "@/data/redesign";
import { MaskLines, Reveal } from "./Reveal";
import { useIsDesktop, useMedia } from "./useMedia";
import WorkDeck from "./WorkDeck";

export function SectionHead({ index, label, title, accent, aside }: { index: string; label: string; title: string; accent: string; aside?: string }) {
  return (
    <div className="flex flex-col gap-8 border-t border-white/10 pt-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex flex-col gap-6">
        <Reveal y={20} className="font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-[#7e7b76]">
          <span className="text-accent">{index}</span> / {label}
        </Reveal>
        <h2 className="font-display text-[13vw] leading-[0.92] sm:text-[9vw] lg:text-[6.5rem]">
          <MaskLines lines={[title, <span key="a" className="font-serif-i text-accent">{accent}</span>]} />
        </h2>
      </div>
      {aside && <Reveal className="max-w-sm text-[0.9375rem] leading-relaxed text-[#a9a6a0]">{aside}</Reveal>}
    </div>
  );
}

type Project = (typeof showcase)[number];

/** One case study card. Sticks to the top, then shrinks and dims as the next card stacks over it. */
function StackCard({ p, i, total, progress }: { p: Project; i: number; total: number; progress: MotionValue<number> }) {
  // Stacking only runs on large screens; on phones a card is taller than the screen, so they sit in a normal list.
  const reducedMotion = useReducedMotion();
  const desktop = useIsDesktop();
  const reduce = reducedMotion || !desktop;
  const start = i / total;
  const scale = useTransform(progress, [start, 1], [1, 1 - (total - i - 1) * 0.06]);
  const dim = useTransform(progress, [start, start + 1 / total], [0, i === total - 1 ? 0 : 0.55]);
  const imgY = useTransform(progress, [Math.max(start - 1 / total, 0), start + 1 / total], ["-8%", "8%"]);
  const host = p.live.replace(/^https?:\/\//, "").replace(/\/$/, "");

  return (
    <div className="relative mb-5 sm:mb-6 lg:sticky lg:top-0 lg:mb-0 lg:flex lg:h-svh lg:items-start lg:justify-center lg:pt-[12vh]">
      <motion.article
        style={{ scale: reduce ? 1 : scale, top: reduce ? 0 : `${i * 1.375}rem` }}
        className="relative w-full origin-top overflow-hidden rounded-3xl border border-white/10 bg-[#121212] shadow-[0_-30px_80px_-30px_rgba(0,0,0,0.9)]"
      >
        <div className="grid lg:grid-cols-12">
          <div className="flex flex-col gap-5 p-6 sm:p-9 lg:col-span-5 lg:gap-6 lg:p-12">
            <div className="flex items-center justify-between font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-[#7e7b76]">
              <span><span className="text-accent">{p.no}</span> / 0{total} — {p.type}</span>
            </div>
            <h3 className="font-display text-[2.625rem] leading-[0.95] sm:text-6xl lg:text-7xl">{p.name}</h3>
            <p className="text-[1.0625rem] leading-snug text-[#e7e3dc] sm:text-lg lg:text-xl">{p.line}</p>
            <div className="grid gap-5 border-t border-white/10 pt-6 md:grid-cols-2 md:gap-6">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-[#7e7b76]">Problem</span>
                <p className="text-[0.875rem] leading-relaxed text-[#a9a6a0]">{p.problem}</p>
              </div>
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-[#7e7b76]">What I built</span>
                <p className="text-[0.875rem] leading-relaxed text-[#a9a6a0]">{p.build}</p>
              </div>
            </div>
            <ul className="flex flex-wrap gap-2">
              {p.stack.split(" · ").map((t) => (
                <li key={t} className="rounded-full border border-white/10 px-3 py-1 font-mono text-[0.6875rem] text-[#bfbab2]">{t}</li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap gap-x-6 gap-y-3 text-[0.875rem] font-medium">
              <a href={p.live} target="_blank" rel="noreferrer" className="border-b border-accent pb-1 text-[#f2efea] hover:text-accent">Live site ↗</a>
              <a href={p.code} target="_blank" rel="noreferrer" className="border-b border-white/25 pb-1 text-[#a9a6a0] hover:text-white">Source code ↗</a>
            </div>
          </div>
          <a href={p.live} target="_blank" rel="noreferrer" data-cursor="Visit" aria-label={`Open ${p.name} live site`} className="group relative block border-t border-white/10 lg:col-span-7 lg:border-t-0 lg:border-l">
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
              <span className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-white/15" /><i className="h-2.5 w-2.5 rounded-full bg-white/15" /><i className="h-2.5 w-2.5 rounded-full bg-white/15" /></span>
              <span className="mx-auto truncate rounded-md bg-white/5 px-3 py-1 font-mono text-[0.6875rem] text-[#8e8b86]">{host}</span>
            </div>
            <div className="relative aspect-16/10 overflow-hidden lg:aspect-auto lg:h-[calc(100%-2.8125rem)]">
              <motion.div style={{ y: reduce ? 0 : imgY }} className="absolute -inset-y-[10%] inset-x-0">
                <Image src={p.image} alt={`${p.name} home page`} fill sizes="(max-width: 1024px) 100vw, 58vw" className="object-cover object-top transition duration-700 group-hover:scale-[1.03]" />
              </motion.div>
            </div>
          </a>
        </div>
        <motion.div aria-hidden="true" style={{ opacity: reduce ? 0 : dim }} className="pointer-events-none absolute inset-0 bg-black" />
      </motion.article>
    </div>
  );
}

export default function Work() {
  const ref = useRef<HTMLDivElement>(null);
  // Phones and tablets get the card deck. With reduced motion, or a screen too short to pin a
  // card (a phone held sideways), everyone gets the plain list instead.
  const reduce = useReducedMotion();
  const short = useMedia("(max-height: 500px)", false);
  const deck = !reduce && !short;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const counter = useTransform(scrollYProgress, (v) => `0${Math.min(showcase.length, Math.floor(v * showcase.length) + 1)}`);

  return (
    <section id="work" className="mx-auto max-w-page px-5 pt-24 sm:px-10 sm:pt-32 lg:pt-44">
      <SectionHead index="01" label="Case studies" title="Selected" accent="work." aside="Three production products. Each one designed, engineered and deployed by me — schema, API, interface and motion." />

      {deck && (
        <div className="mt-8 lg:hidden">
          <WorkDeck />
        </div>
      )}

      <div ref={ref} className={`relative mt-10 ${deck ? "hidden lg:block" : ""}`}>
        {/* live counter that changes as the cards stack */}
        <div className="pointer-events-none sticky top-[5vh] z-20 hidden justify-end lg:flex">
          <span className="font-mono text-xs tracking-[0.2em] text-[#7e7b76]">
            <motion.span className="text-accent">{counter}</motion.span> / 0{showcase.length}
          </span>
        </div>
        {showcase.map((p, i) => (
          <StackCard key={p.name} p={p} i={i} total={showcase.length} progress={scrollYProgress} />
        ))}
      </div>
    </section>
  );
}
