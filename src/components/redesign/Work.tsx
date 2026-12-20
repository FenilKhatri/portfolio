"use client";

import Image from "next/image";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import type { PointerEvent } from "react";
import { showcase } from "@/data/redesign";
import { MaskLines, Reveal } from "./Reveal";

export function SectionHead({ index, label, title, accent, aside }: { index: string; label: string; title: string; accent: string; aside?: string }) {
  return (
    <div className="flex flex-col gap-8 border-t border-white/10 pt-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex flex-col gap-6">
        <Reveal y={20} className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#7e7b76]">
          <span className="text-accent">{index}</span> / {label}
        </Reveal>
        <h2 className="font-display text-[13vw] leading-[0.92] sm:text-[9vw] lg:text-[104px]">
          <MaskLines lines={[title, <span key="a" className="font-serif-i text-accent">{accent}</span>]} />
        </h2>
      </div>
      {aside && <Reveal className="max-w-sm text-[15px] leading-relaxed text-[#a9a6a0]">{aside}</Reveal>}
    </div>
  );
}

/** Screenshot in a browser frame on a 3D plane that tilts toward the cursor. */
function TiltShot({ src, name, href }: { src: string; name: string; href: string }) {
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [7, -7]), { stiffness: 140, damping: 18 });
  const ry = useSpring(useTransform(mx, [-0.5, 0.5], [-9, 9]), { stiffness: 140, damping: 18 });
  const host = href.replace(/^https?:\/\//, "").replace(/\/$/, "");

  const move = (e: PointerEvent<HTMLAnchorElement>) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - r.left) / r.width - 0.5);
    my.set((e.clientY - r.top) / r.height - 0.5);
  };

  return (
    <div className="[perspective:1600px]">
      <motion.a
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open ${name} live site`}
        data-cursor="Visit"
        onPointerMove={move}
        onPointerLeave={() => { mx.set(0); my.set(0); }}
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
        initial={reduce ? false : { clipPath: "inset(12% 12% 12% 12% round 16px)", opacity: 0 }}
        whileInView={{ clipPath: "inset(0% 0% 0% 0% round 16px)", opacity: 1 }}
        viewport={{ once: false, amount: 0.3 }}
        transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-[#141414] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]"
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <span className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-white/15" /><i className="h-2.5 w-2.5 rounded-full bg-white/15" /><i className="h-2.5 w-2.5 rounded-full bg-white/15" /></span>
          <span className="mx-auto truncate rounded-md bg-white/5 px-3 py-1 font-mono text-[11px] text-[#8e8b86]">{host}</span>
        </div>
        <div className="relative aspect-16/10 overflow-hidden">
          <Image
            src={src}
            alt={`${name} home page`}
            fill
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="object-cover object-top transition duration-700 group-hover:scale-[1.03]"
          />
        </div>
      </motion.a>
    </div>
  );
}

export default function Work() {
  return (
    <section id="work" className="mx-auto flex max-w-350 flex-col gap-24 px-5 pt-32 pb-10 sm:px-10 lg:gap-40 lg:pt-44">
      <SectionHead index="01" label="Case studies" title="Selected" accent="work." aside="Three production products. Each one designed, engineered and deployed by me — schema, API, interface and motion." />

      {showcase.map((p, i) => (
        <article key={p.name} className={`grid items-center gap-10 lg:grid-cols-12 lg:gap-14`}>
          <div className={`flex flex-col gap-7 lg:col-span-5 ${i % 2 ? "lg:order-2" : ""}`}>
            <Reveal y={20} className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-[#7e7b76]">
              <span><span className="text-accent">{p.no}</span> — {p.type}</span>
              <span>{p.role}</span>
            </Reveal>
            <h3 className="font-display text-6xl leading-[0.95] sm:text-7xl">
              <MaskLines lines={[p.name]} />
            </h3>
            <Reveal delay={0.05}><p className="text-xl leading-snug text-[#e7e3dc]">{p.line}</p></Reveal>
            <Reveal delay={0.1} className="grid gap-6 border-t border-white/10 pt-6 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7e7b76]">Problem</span>
                <p className="text-[14px] leading-relaxed text-[#a9a6a0]">{p.problem}</p>
              </div>
              <div className="flex flex-col gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7e7b76]">What I built</span>
                <p className="text-[14px] leading-relaxed text-[#a9a6a0]">{p.build}</p>
              </div>
            </Reveal>
            <Reveal delay={0.15} className="flex flex-col gap-5">
              <ul className="flex flex-wrap gap-2">
                {p.stack.split(" · ").map((t) => (
                  <li key={t} className="rounded-full border border-white/10 px-3 py-1 font-mono text-[11px] text-[#bfbab2]">{t}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-6 text-[14px] font-medium">
                <a href={p.live} target="_blank" rel="noreferrer" className="border-b border-accent pb-1 text-[#f2efea] hover:text-accent">Live site ↗</a>
                <a href={p.code} target="_blank" rel="noreferrer" className="border-b border-white/25 pb-1 text-[#a9a6a0] hover:text-white">Source code ↗</a>
              </div>
            </Reveal>
          </div>
          <div className={`lg:col-span-7 ${i % 2 ? "lg:order-1" : ""}`}>
            <TiltShot src={p.image} name={p.name} href={p.live} />
          </div>
        </article>
      ))}
    </section>
  );
}
