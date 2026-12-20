"use client";

import Image from "next/image";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { PointerEvent } from "react";
import { showcase } from "@/data/redesign";
import { MaskLines, Reveal } from "./Reveal";

/** Screenshot on a 3D plane that tilts toward the cursor. */
function TiltShot({ src, name, href }: { src: string; name: string; href: string }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [9, -9]), { stiffness: 150, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-12, 12]), { stiffness: 150, damping: 18 });

  const move = (e: PointerEvent<HTMLAnchorElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };
  const reset = () => { mx.set(0); my.set(0); };

  return (
    <div className="[perspective:1400px]">
      <motion.a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${name}`}
        onPointerMove={move}
        onPointerLeave={reset}
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
        initial={reduce ? false : { clipPath: "inset(18% 18% 18% 18%)", opacity: 0 }}
        whileInView={{ clipPath: "inset(0% 0% 0% 0%)", opacity: 1 }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        className="group relative block border border-white/15 bg-[#111] p-3"
      >
        <div className="relative aspect-16/10 overflow-hidden">
          <Image
            src={src}
            alt={`${name} home page`}
            fill
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="object-cover object-top grayscale brightness-75 transition duration-700 group-hover:scale-[1.04] group-hover:grayscale-0 group-hover:brightness-100"
          />
        </div>
        <span style={{ transform: "translateZ(40px)" }} className="absolute -top-px -left-px h-6 w-6 border-t-2 border-l-2 border-accent" />
        <span style={{ transform: "translateZ(40px)" }} className="absolute -right-px -bottom-px h-6 w-6 border-r-2 border-b-2 border-accent" />
        <span style={{ transform: "translateZ(60px)" }} className="absolute right-5 bottom-5 bg-accent px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-[#0b0705] opacity-0 transition-opacity group-hover:opacity-100">
          Visit ↗
        </span>
      </motion.a>
    </div>
  );
}

export default function Work() {
  return (
    <section id="work" className="mx-auto flex max-w-350 flex-col gap-24 px-5 pt-32 pb-10 sm:px-10 lg:gap-36 lg:pt-40">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 className="font-display text-[18vw] leading-[0.88] uppercase sm:text-[12vw] lg:text-[140px]">
          <MaskLines lines={["Selected", <span key="w" className="text-accent">work <sup className="font-mono text-base align-top text-[#a9a6a0]">(03)</sup></span>]} />
        </h2>
        <Reveal className="max-w-sm text-base leading-relaxed text-[#a9a6a0]">
          Three full-stack products — each designed, built and deployed by me, front to back.
        </Reveal>
      </div>

      {showcase.map((p, i) => (
        <article key={p.name} className={`flex flex-col items-center gap-10 lg:gap-16 ${i % 2 ? "lg:flex-row-reverse" : "lg:flex-row"}`}>
          <div className="flex w-full flex-col gap-6 lg:w-[40%]">
            <Reveal className="flex items-center gap-4 font-mono text-xs uppercase tracking-[0.14em] text-[#a9a6a0]">
              <span className="text-accent">{p.no}</span>
              <span className="h-px flex-1 bg-white/15" />
              <span>{p.type}</span>
            </Reveal>
            <h3 className="font-display text-6xl leading-[0.9] uppercase sm:text-7xl lg:text-[88px]">
              <MaskLines lines={[p.name]} />
            </h3>
            <Reveal delay={0.1} className="flex flex-col gap-6">
              <p className="max-w-lg text-lg leading-relaxed text-[#d6d2cb]">{p.line}</p>
              <ul className="flex flex-col gap-2.5 text-[15px] leading-normal text-[#a9a6a0]">
                {p.features.map((f) => <li key={f}>→ {f}</li>)}
              </ul>
              <span className="font-mono text-xs leading-relaxed text-[#8e8b86]">{p.stack}</span>
              <div className="flex flex-wrap gap-3">
                <a href={p.live} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center border border-accent px-6 text-sm font-semibold text-accent hover:bg-accent hover:text-[#0b0705]">Live site ↗</a>
                <a href={p.code} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center border border-white/25 px-6 text-sm hover:border-white">GitHub ↗</a>
              </div>
            </Reveal>
          </div>
          <div className="w-full lg:w-[60%]">
            <TiltShot src={p.image} name={p.name} href={p.live} />
          </div>
        </article>
      ))}
    </section>
  );
}
