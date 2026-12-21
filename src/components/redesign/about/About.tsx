"use client";

import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";
import { about, tech } from "@/data/about";
import { contact } from "@/data/contact";
import { profile } from "@/data/profile";
import { hoverColor } from "./brand";
import Portrait from "./Portrait";

const EASE = [0.16, 1, 0.3, 1] as const;
type WithBrand = CSSProperties & Record<"--brand", string>;

/** About: black-and-white portrait, a short bio and the tools Fenil works with every day. */
export default function About() {
  const reduce = useReducedMotion();
  const reveal = (delay: number) => ({
    initial: { opacity: 0, y: 28 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.3 },
    transition: { duration: 0.9, delay: reduce ? 0 : delay, ease: EASE },
  });

  return (
    <MotionConfig reducedMotion="user">
      <section id="about" aria-labelledby="about-title" className="mx-auto max-w-page px-5 pt-24 sm:px-10 sm:pt-32 lg:pt-44">
        <div className="grid gap-x-10 gap-y-10 border-t border-white/10 pt-8 md:grid-cols-12 md:grid-rows-[auto_1fr_auto] md:gap-y-8 xl:grid-rows-[auto_1fr] xl:gap-x-12">
          {/* heading — first on phones, beside the photo from tablets up */}
          <div className="md:col-span-7 md:col-start-6 md:row-start-1 xl:col-span-5 xl:col-start-5">
            <motion.p {...reveal(0)} className="font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-[#7e7b76]">
              <span className="text-accent">01</span> / About
            </motion.p>
            <h2 id="about-title" className="font-display mt-6 text-[11vw] leading-[0.95] sm:text-[7vw] md:text-[5vw] xl:text-[4.25rem]">
              <motion.span {...reveal(0.05)} className="block">
                {about.heading}
              </motion.span>
              <motion.span {...reveal(0.12)} className="font-serif-i block text-accent">
                {about.headingAccent}
              </motion.span>
            </h2>
          </div>

          <motion.div {...reveal(0.1)} className="md:col-span-5 md:row-span-2 md:row-start-1 xl:col-span-4">
            <Portrait />
          </motion.div>

          <div className="flex flex-col gap-6 md:col-span-7 md:col-start-6 md:row-start-2 xl:col-span-5 xl:col-start-5">
            <motion.p {...reveal(0.18)} className="max-w-xl text-[1.0625rem] leading-relaxed text-[#d6d2cb] sm:text-lg">
              {about.bio}
            </motion.p>
            <motion.p {...reveal(0.24)} className="max-w-xl border-l border-accent/60 pl-5 text-[0.9375rem] leading-relaxed text-[#a9a6a0] sm:text-base">
              {about.philosophy}
            </motion.p>
            <motion.div {...reveal(0.3)} className="mt-2 flex flex-wrap items-center gap-3">
              <a href={profile.resumeURL} target="_blank" rel="noreferrer" className="group inline-flex min-h-12 items-center gap-3 rounded-full bg-[#f2efea] px-6 text-[0.9375rem] font-medium text-[#0b0b0b] transition hover:bg-accent">
                Download résumé <span aria-hidden="true" className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
              </a>
              <a href={contact.linkedin} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/20 px-6 text-[0.9375rem] text-[#f2efea] transition hover:border-white/60">
                LinkedIn <span aria-hidden="true">↗</span>
              </a>
            </motion.div>
          </div>

          <div className="md:col-span-12 md:row-start-3 xl:col-span-3 xl:col-start-10 xl:row-span-2 xl:row-start-1">
            <motion.p {...reveal(0.1)} className="mb-4 font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-[#7e7b76]">
              Daily stack
            </motion.p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-1 xl:gap-1.5">
              {tech.map((t, i) => (
                <motion.li
                  key={t.name}
                  initial={{ opacity: 0, x: 24 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.6 }}
                  transition={{ duration: 0.7, delay: reduce ? 0 : 0.15 + i * 0.045, ease: EASE }}
                  className="group flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-2.5 py-2 transition-colors duration-300 hover:border-white/20 hover:bg-white/[0.05] xl:py-1.5"
                  style={{ "--brand": hoverColor(t.icon.hex) } as WithBrand}
                >
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white/[0.05] text-[#8e8b86] transition-colors duration-300 group-hover:text-(--brand)">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                      <path d={t.icon.path} />
                    </svg>
                  </span>
                  <span className="min-w-0 truncate text-[0.875rem] text-[#e7e3dc] transition-transform duration-300 group-hover:translate-x-0.5">{t.name}</span>
                  <span className="ml-auto hidden font-mono text-[0.625rem] uppercase tracking-[0.14em] text-[#6f6c67] sm:inline">{t.role}</span>
                </motion.li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}
