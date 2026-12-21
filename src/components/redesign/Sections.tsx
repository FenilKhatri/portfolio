"use client";

import { motion, MotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { jobs, principles, skillAreas } from "@/data/redesign";
import { contact } from "@/data/contact";
import { skills } from "@/data/skills";
import { MaskLines, Reveal } from "./Reveal";
import { SectionHead } from "./Work";

/* ---------- Numbers that count up (and back down) with the scroll ---------- */
function ScrollNumber({ to, progress, suffix = "" }: { to: number; progress: MotionValue<number>; suffix?: string }) {
  const reduce = useReducedMotion();
  const smooth = useSpring(progress, { stiffness: 80, damping: 20 });
  const [val, setVal] = useState(reduce ? to : 0);
  useMotionValueEvent(smooth, "change", (v) => {
    if (!reduce) setVal(Math.round(Math.min(Math.max(v, 0), 1) * to));
  });
  return <span className="tabular-nums">{String(val).padStart(2, "0")}{suffix}</span>;
}

export function Numbers() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const lineW = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const stats = [
    { to: 3, label: "Production products", sub: "Designed, built & deployed solo" },
    { to: 4, label: "Engineering internships", sub: "Now a junior full-stack developer" },
    { to: skills.length, label: "Tools in daily use", sub: "Across the full stack" },
    { to: 3, label: "User roles per system", sub: "Customer · Vendor · Admin" },
  ];
  return (
    <section ref={ref} aria-label="By the numbers" className="mx-auto max-w-page px-5 pt-20 sm:pt-28 sm:px-10 lg:pt-36">
      <div className="relative h-px w-full bg-white/10">
        <motion.div style={{ width: lineW }} className="absolute inset-y-0 left-0 bg-accent" />
      </div>
      <dl className="grid grid-cols-2 gap-y-10 pt-8 sm:gap-y-12 sm:pt-10 lg:grid-cols-4">
        {stats.map((s, i) => (
          <Reveal key={s.label} delay={i * 0.08} y={40} className="flex flex-col gap-3 pr-4 sm:pr-6">
            <dd className="font-display text-7xl leading-none sm:text-8xl lg:text-[7.5rem]">
              <ScrollNumber to={s.to} progress={scrollYProgress} />
            </dd>
            <dt className="flex flex-col gap-1">
              <span className="text-[0.9375rem] text-[#e7e3dc]">{s.label}</span>
              <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-[#7e7b76]">{s.sub}</span>
            </dt>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

/* ---------- Principles: vertical scroll drives a horizontal track ---------- */
export function Principles() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);
  const [dist, setDist] = useState(0);
  useEffect(() => {
    // Slide exactly far enough for the last card to land on screen, at any screen width.
    const measure = () => {
      const el = track.current;
      if (el) setDist(Math.max(el.scrollWidth - window.innerWidth + (window.innerWidth < 640 ? 20 : 40), 0));
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (track.current) ro.observe(track.current);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0.04, 0.96], [0, -dist]);
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  return (
    <section id="principles" ref={ref} className="relative mt-28 h-[320vh] sm:h-[380vh] lg:mt-48">
      <div className="sticky top-0 flex h-svh flex-col justify-center gap-6 overflow-hidden sm:gap-10">
        <div className="mx-auto w-full max-w-page px-5 sm:px-10">
          <SectionHead index="02" label="Approach" title="How I" accent="build." aside="The habits behind the work — the same ones I bring to a team on day one. Keep scrolling →" />
        </div>
        <motion.ol ref={track} style={{ x: reduce ? 0 : x }} className="flex w-max gap-4 sm:gap-5 pl-5 sm:pl-10 lg:pl-[max(2.5rem,calc((100vw-var(--page-max))/2+2.5rem))]">
          {principles.map((p, i) => (
            <li key={p.k} className="flex min-h-[min(46svh,23.75rem)] w-[80vw] max-w-130 shrink-0 flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-[#121212] p-6 sm:h-[52vh] sm:max-h-115 sm:w-[60vw] sm:p-8 lg:w-[38vw] lg:p-12" style={{ transform: `rotate(${i % 2 ? 1.2 : -1.2}deg)` }}>
              <div className="flex items-start justify-between">
                <span className="font-display text-[5.25rem] leading-[0.8] text-white/8 sm:text-[7.5rem] lg:text-[10rem]">{p.k}</span>
                <span className="h-3 w-3 rounded-full bg-accent" />
              </div>
              <div className="flex flex-col gap-4">
                <h3 className="font-display text-[2rem] leading-tight sm:text-4xl lg:text-5xl">{p.title}</h3>
                <p className="max-w-md text-[0.9375rem] leading-relaxed text-[#a9a6a0] sm:text-base">{p.body}</p>
              </div>
            </li>
          ))}
          <li className="flex w-[64vw] max-w-105 shrink-0 items-end p-6 sm:h-[52vh] sm:max-h-115 sm:w-[50vw] sm:p-8 lg:w-[30vw]">
            <p className="font-serif-i text-[2rem] leading-tight text-[#bfbab2] sm:text-4xl lg:text-5xl">Fewer moving parts. <span className="text-accent">Better products.</span></p>
          </li>
        </motion.ol>
        <div className="mx-auto w-full max-w-page px-5 sm:px-10">
          <div className="relative h-px bg-white/10"><motion.div style={{ width: bar }} className="absolute inset-y-0 left-0 bg-accent" /></div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Skills: cards pop in from different directions ---------- */
// Offsets are a share of the card's own width, so phones get a proportionate fly-in.
const entries = [
  { x: "-34%", y: 60, r: -10 },
  { x: "34%", y: -40, r: 8 },
  { x: "-20%", y: 180, r: 6 },
  { x: "28%", y: 160, r: -7 },
];

export function Skills() {
  const reduce = useReducedMotion();
  return (
    <section id="skills" className="mx-auto flex max-w-page flex-col gap-10 px-5 pt-28 sm:gap-14 sm:px-10 lg:pt-48">
      <SectionHead index="03" label="Skills" title="What I" accent="do." />
      <div className="grid gap-5 md:grid-cols-2">
        {skillAreas.map((c, i) => (
          <motion.article
            key={c.title}
            initial={reduce ? false : { opacity: 0, x: entries[i].x, y: entries[i].y, rotate: entries[i].r, scale: 0.85 }}
            whileInView={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
            viewport={{ once: false, amount: 0.35 }}
            transition={{ type: "spring", stiffness: 70, damping: 16, delay: (i % 2) * 0.08 }}
            whileHover={reduce ? undefined : { y: -6 }}
            className="group relative flex min-h-72 flex-col justify-between gap-8 overflow-hidden rounded-3xl border border-white/10 bg-[#121212] p-6 sm:min-h-80 sm:p-8 lg:p-10"
          >
            <div aria-hidden="true" className="absolute -top-24 -right-24 h-56 w-56 rounded-full bg-accent/0 blur-3xl transition-colors duration-500 group-hover:bg-accent/25" />
            <div className="flex items-start justify-between">
              <span className="font-mono text-xs text-[#7e7b76]">0{i + 1}</span>
              <span className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-sm transition group-hover:rotate-45 group-hover:border-accent group-hover:text-accent">↗</span>
            </div>
            <div className="relative flex flex-col gap-5">
              <h3 className="font-display text-[2rem] leading-tight sm:text-4xl lg:text-[2.75rem]">{c.title}</h3>
              <p className="max-w-md text-[0.9375rem] leading-relaxed text-[#a9a6a0]">{c.body}</p>
              <ul className="flex flex-wrap gap-2">
                {c.tags.map((t) => <li key={t} className="rounded-full border border-white/10 px-3 py-1 font-mono text-[0.6875rem] text-[#bfbab2]">{t}</li>)}
              </ul>
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}

/* ---------- Experience: a line draws itself, rows light up as they pass ---------- */
function JobRow({ j, i, progress, total }: { j: (typeof jobs)[number]; i: number; progress: MotionValue<number>; total: number }) {
  const reduce = useReducedMotion();
  const at = (i + 0.5) / total;
  const opacity = useTransform(progress, [at - 0.25, at - 0.05], [0.25, 1]);
  const x = useTransform(progress, [at - 0.25, at - 0.05], [40, 0]);
  const dot = useTransform(progress, [at - 0.06, at - 0.02], [0.4, 1]);
  return (
    <li className="relative py-8 pl-8 sm:py-10 sm:pl-10 md:pl-16">
      <motion.span style={reduce ? undefined : { scale: dot }} className={`absolute top-10 sm:top-12 left-0 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 ${j.current ? "border-accent bg-accent" : "border-[#f2efea] bg-[#0b0b0b]"}`} />
      <motion.div style={reduce ? undefined : { opacity, x }} className="grid gap-3 md:grid-cols-12 md:items-baseline">
        <span className={`font-mono text-[0.6875rem] uppercase tracking-[0.16em] md:col-span-3 ${j.current ? "text-accent" : "text-[#7e7b76]"}`}>{j.when}</span>
        <span className="font-display text-[1.75rem] leading-tight sm:text-3xl md:col-span-4 lg:text-[2.5rem]">{j.org}</span>
        <span className="text-[0.9375rem] leading-relaxed text-[#a9a6a0] md:col-span-5">{j.what}</span>
      </motion.div>
    </li>
  );
}

export function Experience() {
  const ref = useRef<HTMLOListElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const h = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  return (
    <section id="experience" className="mx-auto flex max-w-page flex-col gap-10 px-5 pt-28 sm:gap-14 sm:px-10 lg:pt-48">
      <SectionHead index="04" label="Experience" title="Where I've" accent="shipped." />
      <ol ref={ref} className="relative ml-2">
        <span aria-hidden="true" className="absolute top-0 bottom-0 left-0 w-px bg-white/10" />
        <motion.span aria-hidden="true" style={{ height: h }} className="absolute top-0 left-0 w-px bg-accent" />
        {jobs.map((j, i) => <JobRow key={j.org} j={j} i={i} total={jobs.length} progress={scrollYProgress} />)}
      </ol>
      <Reveal className="font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-[#7e7b76]">
        Education — B.E., S. P. B. Patel Engineering College · 2022 — 2026
      </Reveal>
    </section>
  );
}

/* ---------- Contact ---------- */
export function Contact() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] });
  const scale = useTransform(scrollYProgress, [0, 1], [0.86, 1]);
  const copy = () => {
    navigator.clipboard?.writeText(contact.email);
    toast.success("Email copied", { description: contact.email });
  };
  return (
    <section ref={ref} id="contact" className="relative mx-auto flex max-w-page flex-col gap-10 overflow-hidden px-5 pt-32 pb-24 sm:gap-12 sm:px-10 sm:pt-44 lg:pt-56">
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-[60vh] w-[80vw] -translate-x-1/2 rounded-full bg-accent/10 blur-[8.75rem]" />
      <Reveal y={20} className="relative font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-[#7e7b76]">
        <span className="text-accent">05</span> / Contact
      </Reveal>
      <motion.h2 style={{ scale }} className="font-display relative origin-left text-[14vw] leading-[0.9] lg:text-[10.5rem]">
        <MaskLines lines={["Have a product", <span key="a">in mind? <span className="font-serif-i text-accent">Let&rsquo;s talk.</span></span>]} />
      </motion.h2>
      <Reveal className="relative flex flex-col gap-8 border-t border-white/10 pt-8 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <a href={`mailto:${contact.email}`} className="inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-[#f2efea] px-8 text-base font-medium text-[#0b0b0b] transition hover:bg-accent">
            Start a conversation →
          </a>
          <button onClick={copy} className="inline-flex min-h-14 min-w-0 items-center justify-center rounded-full border border-white/20 px-6 font-mono text-xs text-[#d6d2cb] hover:border-white/60">
            <span className="truncate">{contact.email}</span> <span className="ml-3 text-[#7e7b76]">copy</span>
          </button>
        </div>
        <nav aria-label="Social" className="flex flex-wrap gap-7 text-sm">
          <a href={contact.github} target="_blank" rel="noreferrer" className="text-[#a9a6a0] hover:text-white">GitHub ↗</a>
          <a href={contact.linkedin} target="_blank" rel="noreferrer" className="text-[#a9a6a0] hover:text-white">LinkedIn ↗</a>
          <a href="https://instagram.com/fenil_khatri_913" target="_blank" rel="noreferrer" className="text-[#a9a6a0] hover:text-white">Instagram ↗</a>
        </nav>
      </Reveal>
      <footer className="relative mt-10 flex flex-col gap-3 sm:mt-16 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 border-t border-white/10 pt-6 font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-[#7e7b76]">
        <span>© {new Date().getFullYear()} Fenil Khatri — Designed & engineered in-house</span>
        <span className="hidden [@media(pointer:fine)]:inline">Press <kbd className="rounded border border-white/20 px-1.5 py-0.5">⌘K</kbd> to navigate</span>
        <a href="https://github.com/FenilKhatri/portfolio" target="_blank" rel="noreferrer" className="hover:text-white">View source ↗</a>
      </footer>
    </section>
  );
}
