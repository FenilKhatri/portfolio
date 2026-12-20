"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import ParticlePortrait from "./ParticlePortrait";
import { profile } from "@/data/profile";

const ease = [0.16, 1, 0.3, 1] as const;
const INTRO = 1.5; // seconds, waits for the opening curtain

export default function Hero() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const nameY = useTransform(scrollYProgress, [0, 1], ["0%", "-35%"]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const rise = (d: number) =>
    reduce
      ? {}
      : { initial: { y: "110%" }, animate: { y: "0%" }, transition: { duration: 1.1, delay: INTRO + d, ease } };
  const fadeIn = (d: number) =>
    reduce
      ? {}
      : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay: INTRO + d, ease } };

  return (
    <section ref={ref} id="home" className="relative overflow-hidden bg-[radial-gradient(ellipse_70%_60%_at_70%_55%,#1f0e08_0%,#0b0b0b_70%)]">
      <div className="relative mx-auto flex min-h-svh max-w-350 flex-col px-5 pt-24 pb-10 sm:px-10 lg:pt-28">
        {/* 3D particle portrait — your original photo, background included */}
        <motion.div
          style={{ opacity: reduce ? 1 : fade }}
          className="relative mx-auto aspect-square w-full max-w-130 lg:absolute lg:top-0 lg:right-0 lg:bottom-0 lg:mx-0 lg:aspect-auto lg:w-[58%] lg:max-w-none"
        >
          <ParticlePortrait src="/images/profile/image.png" />
          <span className="pointer-events-none absolute top-28 right-6 hidden font-mono text-[11px] tracking-widest text-[#a9a6a0] lg:block">
            [ move your cursor ]
          </span>
        </motion.div>

        {/* Name */}
        <motion.h1
          style={{ y: reduce ? 0 : nameY }}
          aria-label={profile.name}
          className="font-display pointer-events-none relative z-10 mt-6 text-[25vw] leading-[0.88] uppercase text-[#f2efea] sm:text-[20vw] lg:mt-10 lg:text-[min(15vw,250px)]"
        >
          <span className="block overflow-hidden"><motion.span className="block" {...rise(0)}>Fenil</motion.span></span>
          <span className="block overflow-hidden"><motion.span className="block text-transparent [-webkit-text-stroke:1.5px_#f2efea] lg:[-webkit-text-stroke:2px_#f2efea]" {...rise(0.1)}>Khatri</motion.span></span>
        </motion.h1>

        {/* Bottom row */}
        <div className="relative z-10 mt-10 flex flex-col gap-8 lg:mt-auto lg:max-w-[46%]">
          <motion.div {...fadeIn(0.35)} className="flex flex-col gap-4">
            <span className="font-mono text-xs uppercase tracking-[0.18em] text-accent">Full-stack developer · MERN</span>
            <p className="max-w-md text-lg leading-relaxed text-[#d6d2cb]">
              I design and ship web products end to end — from the Mongo schema to the last pixel of motion.
            </p>
          </motion.div>
          <motion.div {...fadeIn(0.5)} className="flex flex-wrap items-center gap-4">
            <a href="#work" className="inline-flex min-h-13 items-center gap-3 bg-accent px-7 font-semibold text-[#0b0705] transition-transform hover:-translate-y-0.5">
              See selected work ↘
            </a>
            <a href={profile.resumeURL} target="_blank" rel="noreferrer" className="inline-flex min-h-13 items-center border border-white/25 px-7 font-mono text-xs uppercase tracking-[0.14em] text-[#f2efea] hover:border-accent hover:text-accent">
              Résumé ↗
            </a>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
