"use client";

import { motion, MotionConfig, useInView, useReducedMotion } from "framer-motion";
import { useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { principles } from "@/data/redesign";
import { useMedia } from "../useMedia";
import { approachArt } from "./ApproachArt";
import { cardPose, shortestStep, slotsAround, swipe, wrap } from "./carousel";

const EASE = [0.16, 1, 0.3, 1] as const;
const N = principles.length;

type Principle = (typeof principles)[number];

function Card({ p, index, offset, compact, live, onSelect }: { p: Principle; index: number; offset: number; compact: boolean; live: boolean; onSelect: () => void }) {
  const pose = cardPose(offset, compact);
  const centre = offset === 0;
  const Art = approachArt[index];
  return (
    <motion.article
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${N}: ${p.title}`}
      aria-hidden={!centre}
      initial={false}
      animate={{ x: `${pose.x}%`, rotateY: pose.rotateY, scale: pose.scale, opacity: pose.opacity }}
      transition={{ type: "spring", stiffness: 160, damping: 24, mass: 0.9 }}
      style={{ zIndex: pose.zIndex, width: "var(--card-w)", marginLeft: "calc(var(--card-w) / -2)" }}
      onClick={centre ? undefined : onSelect}
      className={`absolute top-0 left-1/2 ${centre ? "" : "cursor-pointer"} ${Math.abs(offset) >= 2 ? "pointer-events-none" : ""}`}
      data-cursor={centre ? undefined : offset < 0 ? "Prev" : "Next"}
    >
      <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#121212] shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]">
        <div className="relative aspect-16/10 border-b border-white/10 bg-[#0e0e0e] bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.05)_1px,transparent_0)] bg-size-[18px_18px]">
          <div aria-hidden="true" className={`absolute -top-16 -right-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl transition-opacity duration-700 ${centre ? "opacity-100" : "opacity-0"}`} />
          <div className="absolute inset-0 p-3 sm:p-4">
            <Art on={centre && live} />
          </div>
        </div>
        <div className="flex flex-col gap-3 p-5 sm:p-6">
          <span className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-[#7e7b76]">
            <span className="text-accent">{p.k}</span> / 0{N}
          </span>
          <h3 className="font-display text-[1.625rem] leading-[1.05] text-[#f2efea] sm:text-[1.875rem] lg:text-[2rem]">{p.title}</h3>
          <p className="min-h-[4.5em] text-[0.9375rem] leading-relaxed text-[#a9a6a0]">{p.body}</p>
        </div>
        {/* cards beside the centre sit in shadow */}
        <motion.div aria-hidden="true" initial={false} animate={{ opacity: pose.dim }} transition={{ duration: 0.5 }} className="pointer-events-none absolute inset-0 bg-[#0b0b0b]" />
      </div>
    </motion.article>
  );
}

function ArrowButton({ dir, onClick }: { dir: -1 | 1; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir < 0 ? "Previous principle" : "Next principle"}
      className="glass-chip grid h-12 w-12 place-items-center rounded-full text-[#f2efea] transition hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent active:scale-95"
    >
      <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-4 w-4 ${dir < 0 ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 8h10M9 4l4 4-4 4" />
      </svg>
    </button>
  );
}

/** Approach: the principles as a 3D card carousel, laid out like the reference's project showcase. */
export default function Approach() {
  const reduce = useReducedMotion();
  const compact = !useMedia("(min-width: 640px)", true);
  const [position, setPosition] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  // a drag that starts on a side card shouldn't also count as a click on it
  const dragged = useRef(false);
  const inView = useInView(stage, { amount: 0.4 });
  const active = wrap(position, N);

  const go = (step: number) => setPosition((p) => p + step);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      go(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(-1);
    }
  };

  const reveal = (delay: number) => ({
    initial: { opacity: 0, y: 28 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.3 },
    transition: { duration: 0.9, delay: reduce ? 0 : delay, ease: EASE },
  });

  return (
    <MotionConfig reducedMotion="user">
      <section id="principles" aria-labelledby="approach-title" className="relative mx-auto max-w-page px-5 pt-28 sm:px-10 lg:pt-48">
        <div className="grid gap-12 border-t border-white/10 pt-8 xl:grid-cols-12 xl:items-center xl:gap-6">
          <div className="flex flex-col xl:col-span-4">
            <motion.p {...reveal(0)} className="font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-[#7e7b76]">
              <span className="text-accent">03</span> / Approach
            </motion.p>
            <h2 id="approach-title" className="font-display mt-6 text-[13vw] leading-[0.92] sm:text-[9vw] lg:text-[5.75rem]">
              <motion.span {...reveal(0.05)} className="block">
                How I
              </motion.span>
              <motion.span {...reveal(0.12)} className="font-serif-i block text-accent">
                build.
              </motion.span>
            </h2>
            <motion.p {...reveal(0.2)} className="mt-6 max-w-[22rem] text-[0.9375rem] leading-relaxed text-[#a9a6a0] sm:text-base">
              The habits behind the work — the same ones I bring to a team on day one.
            </motion.p>
            <motion.div {...reveal(0.28)} className="mt-8">
              <a href="#work" className="group inline-flex min-h-12 items-center gap-3 rounded-full border border-white/20 px-6 text-[0.9375rem] text-[#f2efea] transition hover:border-white/60">
                See them in my work <span aria-hidden="true" className="transition group-hover:translate-x-1">→</span>
              </a>
            </motion.div>
            <motion.p {...reveal(0.36)} className="font-serif-i mt-12 hidden text-[1.75rem] leading-tight text-[#bfbab2] xl:block">
              Fewer moving parts. <span className="text-accent">Better products.</span>
            </motion.p>
          </div>

          <div className="xl:col-span-8">
            <div
              role="region"
              aria-roledescription="carousel"
              aria-label="How I build: four principles"
              tabIndex={0}
              onKeyDown={onKey}
              className="relative rounded-3xl outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-accent"
            >
              <motion.div
                ref={stage}
                onPointerDown={() => (dragged.current = false)}
                onPanStart={() => (dragged.current = true)}
                onPanEnd={(_, info) => {
                  const step = swipe(info.offset.x, info.velocity.x);
                  if (step) go(step);
                }}
                className="relative h-[25rem] [--card-w:min(78vw,20rem)] select-none sm:h-[27.75rem] sm:[--card-w:24rem] xl:h-[28.25rem] xl:[--card-w:25rem]"
                style={{ perspective: 1400, touchAction: "pan-y" }}
              >
                {slotsAround(position, N, 2).map((slot) => (
                  <Card key={slot.key} p={principles[slot.item]} index={slot.item} offset={slot.offset} compact={compact} live={inView} onSelect={() => !dragged.current && go(slot.offset)} />
                ))}
              </motion.div>

              <div className="mt-6 flex items-center justify-center gap-5 sm:mt-8">
                <ArrowButton dir={-1} onClick={() => go(-1)} />
                <div className="flex items-center gap-2">
                  {principles.map((p, i) => (
                    <button
                      key={p.k}
                      type="button"
                      onClick={() => go(shortestStep(active, i, N))}
                      aria-label={`Show principle ${i + 1}: ${p.title}`}
                      aria-current={i === active ? "true" : undefined}
                      className="group grid h-11 place-items-center px-1"
                    >
                      <span className={`block h-1.5 rounded-full transition-all duration-500 ${i === active ? "w-7 bg-accent" : "w-1.5 bg-white/25 group-hover:bg-white/60"}`} />
                    </button>
                  ))}
                </div>
                <ArrowButton dir={1} onClick={() => go(1)} />
              </div>
              <p aria-live="polite" className="sr-only">
                Principle {active + 1} of {N}: {principles[active].title}
              </p>
            </div>
          </div>

          <p className="font-serif-i text-[1.75rem] leading-tight text-[#bfbab2] xl:hidden">
            Fewer moving parts. <span className="text-accent">Better products.</span>
          </p>
        </div>
      </section>
    </MotionConfig>
  );
}
