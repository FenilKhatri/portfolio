"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef, useState } from "react";
import ParticlePortrait from "./ParticlePortrait";
import { useFinePointer } from "./useMedia";
import { profile } from "@/data/profile";

const ease = [0.16, 1, 0.3, 1] as const;
const INTRO = 1.5; // waits for the opening curtain

export default function Hero() {
  const reduce = useReducedMotion();
  const fine = useFinePointer();
  const [resolved, setResolved] = useState(false);
  const [tried, setTried] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "-25%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const rise = (d: number) =>
    reduce ? {} : { initial: { y: "110%" }, animate: { y: "0%" }, transition: { duration: 1.1, delay: INTRO + d, ease } };
  const fadeIn = (d: number) =>
    reduce ? {} : { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay: INTRO + d, ease } };

  const meta = [
    { k: "Currently", v: "Upmetrics Solution" },
    { k: "Focus", v: "Next.js · Node · TypeScript" },
    { k: "Status", v: "Open to full-time roles", live: true },
  ];

  return (
    <section ref={ref} id="home" className="relative overflow-hidden">
      {/* hairline grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-size-[calc(100%/6)_100%]" />
      <div aria-hidden="true" className="pointer-events-none absolute top-1/2 right-[-10%] h-[70vh] w-[70vh] -translate-y-1/2 rounded-full bg-accent/10 blur-[7.5rem]" />

      <div className="relative mx-auto flex min-h-svh max-w-page flex-col px-5 pt-20 pb-8 sm:px-10 sm:pt-24 lg:pt-28">
        <motion.div
          style={{ opacity: reduce ? 1 : fade }}
          className="relative mx-auto aspect-square w-full max-w-[min(32.5rem,52svh)] lg:absolute lg:top-0 lg:right-0 lg:bottom-0 lg:mx-0 lg:aspect-auto lg:w-[56%] lg:max-w-none"
          data-cursor="Hover"
        >
          <ParticlePortrait
            src="/images/profile/image.png"
            onResolve={(on) => {
              setResolved(on);
              setTried(true);
            }}
          />
          {/* shows once the particles have assembled; touch screens get a tap prompt */}
          <motion.span
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: reduce ? 0 : INTRO + 1.4 }}
            className="pointer-events-none absolute bottom-[2%] left-1/2 z-20 flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap font-mono text-[0.6875rem] tracking-widest text-[#a9a6a0] lg:right-6 lg:bottom-28 lg:left-auto lg:translate-x-0"
          >
            {!fine && (
              <span aria-hidden="true" className="relative flex h-2 w-2">
                {!tried && <span className="absolute inset-0 animate-ping rounded-full bg-accent/70" />}
                <span className="relative h-2 w-2 rounded-full bg-accent" />
              </span>
            )}
            {fine ? "( hover to resolve )" : resolved ? "( tap to scatter )" : "( tap to resolve )"}
          </motion.span>
        </motion.div>

        <motion.div style={{ y: reduce ? 0 : textY }} className="relative z-10 mt-8 lg:mt-6 lg:max-w-[52%]">
          <motion.p {...fadeIn(0)} className="mb-6 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-[#a9a6a0]">
            <span className="h-px w-10 bg-accent" /> Full-stack engineer
          </motion.p>
          <h1 aria-label={`${profile.name} — I engineer web products that feel effortless.`} className="font-display text-[15vw] leading-[0.9] text-[#f2efea] sm:text-[11vw] lg:text-[min(6.4vw,6.5rem)]">
            <span className="block overflow-hidden pb-[0.06em]"><motion.span className="block" {...rise(0)}>I engineer</motion.span></span>
            <span className="block overflow-hidden pb-[0.06em]"><motion.span className="block" {...rise(0.08)}>web products</motion.span></span>
            <span className="block overflow-hidden pb-[0.1em]"><motion.span className="font-serif-i block text-accent" {...rise(0.16)}>that feel effortless.</motion.span></span>
          </h1>
          <motion.p {...fadeIn(0.35)} className="mt-6 max-w-md text-[1.0625rem] leading-relaxed text-[#bfbab2] sm:mt-8 sm:text-lg">
            I&rsquo;m <span className="text-[#f2efea]">Fenil Khatri</span> — I build production MERN and Next.js products end to end, from the data model to the last frame of motion.
          </motion.p>
          <motion.div {...fadeIn(0.5)} className="mt-8 flex flex-wrap items-center gap-3 sm:mt-9">
            <a href="#work" className="group inline-flex min-h-13 items-center gap-3 rounded-full bg-[#f2efea] px-7 text-[0.9375rem] font-medium text-[#0b0b0b] transition hover:bg-accent">
              View case studies <span className="transition group-hover:translate-x-1">→</span>
            </a>
            <a href={profile.resumeURL} target="_blank" rel="noreferrer" className="inline-flex min-h-13 items-center rounded-full border border-white/20 px-7 text-[0.9375rem] text-[#f2efea] hover:border-white/60">
              Résumé
            </a>
          </motion.div>
        </motion.div>

        <motion.dl {...fadeIn(0.65)} className="relative z-10 mt-12 grid grid-cols-2 gap-5 sm:mt-14 border-t border-white/10 pt-6 sm:grid-cols-3 lg:mt-auto lg:max-w-[52%]">
          {meta.map((m) => (
            <div key={m.k} className={`flex flex-col gap-1.5 ${m.live ? "col-span-2 sm:col-span-1" : ""}`}>
              <dt className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-[#7e7b76]">{m.k}</dt>
              <dd className="flex items-center gap-2 text-sm text-[#e7e3dc]">
                {m.live && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />}{m.v}
              </dd>
            </div>
          ))}
        </motion.dl>
      </div>
    </section>
  );
}
