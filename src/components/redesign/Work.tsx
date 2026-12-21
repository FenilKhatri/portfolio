"use client";

import Image from "next/image";
import dynamic from "next/dynamic";
import { motion, MotionConfig, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "framer-motion";
import type { MotionValue } from "framer-motion";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { showcase } from "@/data/redesign";
import { currentQuality } from "./hero-scene/quality";
import { MaskLines, Reveal } from "./Reveal";
import { useMedia } from "./useMedia";
import { restProgress, totalUnits, workFrame } from "./work-scene/timeline";

/** The laptop scene loads in its own chunk (shared with the hero's), only when needed. */
const WorkCanvas = dynamic(() => import("./work-scene/WorkCanvas"), { ssr: false });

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

const N = showcase.length;
const EASE = [0.16, 1, 0.3, 1] as const;
const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const noSubscribe = () => () => undefined;

const pillSolid =
  "group inline-flex min-h-12 items-center gap-2 rounded-full bg-[#f2efea] px-6 text-[0.9375rem] font-medium text-[#0b0b0b] transition hover:bg-accent";
/** without a display class, so callers can show or hide it without two display classes fighting */
const pillLineBox = "min-h-12 items-center gap-2 rounded-full border border-white/20 px-6 text-[0.9375rem] text-[#f2efea] transition hover:border-white/60";
const pillLine = `inline-flex ${pillLineBox}`;

/** A project's screenshot in a browser window: the showcase without 3D, and the list on very short screens. */
function BrowserFrame({ p }: { p: Project }) {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-white/10 bg-[#121212] shadow-[0_40px_90px_-40px_rgba(0,0,0,0.95)]">
      <div className="flex items-center gap-3 border-b border-white/10 px-4 py-2.5">
        <span className="flex gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <i className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <i className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        <span className="mx-auto truncate rounded-md bg-white/5 px-3 py-1 font-mono text-[0.6875rem] text-[#8e8b86]">{host(p.live)}</span>
      </div>
      <div className="relative aspect-16/10 bg-[#0d0e12]">
        <Image src={p.image} alt={`${p.name} home page`} fill sizes="(max-width: 1024px) 92vw, 52vw" className="object-contain" />
      </div>
    </div>
  );
}

/** Progress through one project's turn. */
function Bar({ progress, i }: { progress: MotionValue<number>; i: number }) {
  const scaleX = useTransform(progress, (v) => workFrame(v, N).turns[i]);
  return (
    <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.12]">
      <motion.span style={{ scaleX }} className="absolute inset-0 origin-left rounded-full bg-[#f2efea]" />
    </span>
  );
}

/** One project's case notes. All three stay in the page; only the current one shows. */
function Notes({ p, offset, open, onToggle, onFocusProject }: { p: Project; offset: number; open: boolean; onToggle: () => void; onFocusProject: () => void }) {
  const detailsId = useId();
  const current = offset === 0;
  return (
    <motion.article
      aria-label={`${p.name}, project ${Number(p.no)} of ${N}`}
      initial={false}
      animate={current ? { opacity: 1, y: 0, filter: "blur(0px)" } : { opacity: 0, y: offset > 0 ? 36 : -36, filter: "blur(8px)" }}
      transition={{ duration: 0.6, ease: EASE }}
      onFocus={() => !current && onFocusProject()}
      className={`col-start-1 row-start-1 ${current ? "" : "pointer-events-none"}`}
    >
      <p className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-[#7e7b76]">{p.type}</p>
      <h3 className="font-display mt-3 text-[2.5rem] leading-[0.95] sm:text-5xl lg:text-[4.25rem]">{p.name}</h3>
      <p className="mt-3 line-clamp-3 text-[1rem] leading-snug text-[#e7e3dc] sm:text-lg lg:line-clamp-none">{p.line}</p>

      {/* on desktop the details are always out; on phones they open under "Case notes" */}
      <div id={detailsId} className={`${open ? "grid" : "hidden"} mt-5 gap-5 border-t border-white/10 pt-5 sm:grid-cols-2 lg:grid`}>
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-[#7e7b76]">Problem</span>
          <p className="text-[0.875rem] leading-relaxed text-[#a9a6a0]">{p.problem}</p>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-[#7e7b76]">What I built</span>
          <p className="text-[0.875rem] leading-relaxed text-[#a9a6a0]">{p.build}</p>
        </div>
        <ul className="flex flex-wrap gap-2 sm:col-span-2">
          {p.stack.split(" · ").map((t) => (
            <li key={t} className="rounded-full border border-white/10 px-3 py-1 font-mono text-[0.6875rem] text-[#bfbab2]">
              {t}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 lg:mt-7">
        <a href={p.live} target="_blank" rel="noreferrer" className={pillSolid}>
          Live site <span aria-hidden="true" className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5">↗</span>
        </a>
        <a href={p.code} target="_blank" rel="noreferrer" className={`${pillLineBox} ${open ? "inline-flex" : "hidden lg:inline-flex"}`}>
          Source code <span aria-hidden="true">↗</span>
        </a>
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={detailsId} className={`${pillLineBox} inline-flex lg:hidden`}>
          {open ? "Hide notes" : "Case notes"}
        </button>
      </div>
    </motion.article>
  );
}

/**
 * The pinned showcase. The laptop from the hero comes back: it arrives shut,
 * opens on the first project, dips its lid to switch to the next one as you
 * scroll, and shuts again at the end.
 */
function Showcase() {
  const reduce = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const tier = useSyncExternalStore(noSubscribe, currentQuality, () => null);
  const wide = useMedia("(min-width: 1024px)", true);
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(false);
  // phones: the current project's case notes, opened in place of the laptop
  const [notesOpen, setNotesOpen] = useState(false);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    const i = workFrame(v, N).index;
    if (i !== index) {
      setIndex(i);
      setNotesOpen(false);
    }
  });

  // render the laptop only while the section is on screen
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /** Keyboard focus landing on a project that isn't showing scrolls to it. */
  const goTo = (i: number) => {
    const el = wrap.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * restProgress(i, N), behavior: reduce ? "auto" : "smooth" });
  };

  const p = showcase[index];

  return (
    <div ref={wrap} className="relative mt-6 lg:mt-10" style={{ height: `${totalUnits(N) * 100}svh` }}>
      <div className="sticky top-0 flex h-svh flex-col gap-5 pt-[calc(env(safe-area-inset-top)+4.75rem)] pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:grid lg:grid-cols-12 lg:items-center lg:gap-8 lg:pt-20 lg:pb-8">
        {/* the laptop */}
        <div className={`relative min-h-[12rem] flex-1 lg:order-last lg:col-span-7 lg:block lg:h-[76svh] lg:flex-none ${notesOpen ? "hidden" : ""}`}>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-[12%] bottom-[6%] h-2/5 rounded-full bg-accent/[0.08] blur-3xl" />
          {tier && tier !== "static" ? (
            <WorkCanvas quality={tier} progress={scrollYProgress} wide={wide} active={active} />
          ) : (
            <div className="absolute inset-0 grid place-items-center">
              {showcase.map((s, i) => (
                <motion.div
                  key={s.name}
                  initial={false}
                  animate={{ opacity: i === index ? 1 : 0, scale: i === index ? 1 : 0.97 }}
                  transition={{ duration: 0.5, ease: EASE }}
                  className="col-start-1 row-start-1 w-full max-w-3xl"
                  aria-hidden={i !== index}
                >
                  <BrowserFrame p={s} />
                </motion.div>
              ))}
            </div>
          )}
          {/* the laptop doubles as a link to the live site (keyboard users have the button in the notes) */}
          <a href={p.live} target="_blank" rel="noreferrer" tabIndex={-1} data-cursor="Visit" aria-label={`Open ${p.name} live site`} className="absolute inset-[14%] hidden lg:block" />
        </div>

        {/* case notes */}
        <div className={`relative lg:col-span-5 ${notesOpen ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : ""}`}>
          <div className="mb-4 flex items-end justify-between gap-6 lg:mb-8">
            <p className="font-display flex items-baseline text-[2.125rem] leading-none text-[#f2efea]">
              <span className="sr-only">
                Project {index + 1} of {N}
              </span>
              <span aria-hidden="true" className="relative inline-block h-[1em] overflow-hidden">
                <motion.span className="block" animate={{ y: `${-index}em` }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
                  {showcase.map((s) => (
                    <span key={s.no} className="block h-[1em] leading-none">
                      {s.no}
                    </span>
                  ))}
                </motion.span>
              </span>
              <span aria-hidden="true" className="ml-2 text-[0.9375rem] tracking-normal text-[#6f6c67]">
                / 0{N}
              </span>
            </p>
            <div aria-hidden="true" className="flex w-[44%] gap-1.5 pb-2 lg:w-1/2">
              {showcase.map((s, i) => (
                <Bar key={s.no} progress={scrollYProgress} i={i} />
              ))}
            </div>
          </div>
          <div className="grid">
            {showcase.map((s, i) => (
              <Notes key={s.name} p={s} offset={i - index} open={notesOpen && i === index} onToggle={() => setNotesOpen((o) => !o)} onFocusProject={() => goTo(i)} />
            ))}
          </div>
          <motion.p
            aria-hidden="true"
            initial={false}
            animate={{ opacity: index < N - 1 ? 1 : 0 }}
            className="mt-8 hidden items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-[#7e7b76] lg:flex"
          >
            Scroll for the next project <span className="motion-safe:animate-bounce">↓</span>
          </motion.p>
        </div>
      </div>
    </div>
  );
}

/** Very short screens (a phone held sideways): no pinning, just the projects one after another. */
function ProjectList() {
  return (
    <ol className="mt-10 flex flex-col gap-14">
      {showcase.map((p) => (
        <li key={p.name} className="grid items-center gap-6 md:grid-cols-2">
          <BrowserFrame p={p} />
          <div>
            <p className="font-mono text-[0.6875rem] uppercase tracking-[0.18em] text-[#7e7b76]">
              <span className="text-accent">{p.no}</span> / 0{N} — {p.type}
            </p>
            <h3 className="font-display mt-3 text-4xl leading-[0.95]">{p.name}</h3>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-[#a9a6a0]">{p.build}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={p.live} target="_blank" rel="noreferrer" className={pillSolid}>
                Live site <span aria-hidden="true">↗</span>
              </a>
              <a href={p.code} target="_blank" rel="noreferrer" className={pillLine}>
                Source code <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function Work() {
  const short = useMedia("(max-height: 500px)", false);
  return (
    <MotionConfig reducedMotion="user">
      <section id="work" className="mx-auto max-w-page px-5 pt-24 sm:px-10 sm:pt-32 lg:pt-44">
        <SectionHead index="02" label="Case studies" title="Selected" accent="work." aside="Three production products. Each one designed, engineered and deployed by me — schema, API, interface and motion." />
        {short ? <ProjectList /> : <Showcase />}
      </section>
    </MotionConfig>
  );
}
