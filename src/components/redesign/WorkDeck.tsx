"use client";

import Image from "next/image";
import {
  motion,
  MotionValue,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import { useEffect, useId, useRef, useState } from "react";
import { showcase } from "@/data/redesign";

/*
 * Case studies on phones and tablets: a deck of cards pinned to the screen.
 * Scrolling deals the top card up and away to uncover the next one. Each
 * card flips over to show its case notes.
 */

type Project = (typeof showcase)[number];

const N = showcase.length;
/** Share of the pinned scroll spent resting on each card; the rest deals cards away. */
const HOLD = 0.12;
const DEAL = (1 - N * HOLD) / Math.max(N - 1, 1);
/** How far each waiting card shows below the one in front of it, in px. */
const PEEK = 15;

/** The deck: up to 520px wide; as tall as a 16:10 screenshot plus the text needs, or what's left of the screen. */
const STAGE_W = "min(100cqw, 520px)";
const STAGE_H = "min(calc(100cqh - 86px), calc(min(100cqw, 520px) * 0.625 + 330px))";

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Cards dealt so far: 0 … N-1, fractional while a card is in the air. */
const dealtAt = (p: number) => {
  let k = 0;
  for (let i = 0; i < N - 1; i++) k += clamp01((p - ((i + 1) * HOLD + i * DEAL)) / DEAL);
  return k;
};

/** Where in the pinned scroll card i rests, as a share of it. */
const restAt = (i: number) => i * (HOLD + DEAL) + HOLD / 2;

/** How far through its turn card i is, for the progress bars. */
const turnAt = (p: number, i: number) => {
  const start = i * (HOLD + DEAL);
  const end = i === N - 1 ? 1 : (i + 1) * (HOLD + DEAL);
  return clamp01((p - start) / (end - start));
};

type Pose = { y: number; x: number; rotate: number; rotateX: number; scale: number; opacity: number; dim: number };

/**
 * depth > 0: waiting in the deck. 0: on top. < 0: being dealt away.
 * enter: 0 → 1 as the deck scrolls up into place (cards start fanned out).
 */
function pose(depth: number, enter: number, i: number, vh: number): Pose {
  const side = i % 2 ? 1 : -1;
  if (depth < 0) {
    const t = clamp01(-depth);
    const q = smooth(t);
    return {
      y: -q * vh * 0.9,
      x: side * q * 40,
      rotate: side * q * 12,
      rotateX: q * 28,
      scale: 1 - q * 0.08,
      opacity: t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4,
      dim: 0,
    };
  }
  const d = Math.min(depth, 3);
  const spread = 1 - enter;
  return {
    y: d * PEEK + spread * spread * (120 + i * 70),
    x: spread * side * (8 + i * 12),
    rotate: side * Math.min(d, 1.5) * 2.2 + spread * side * (5 + i * 3),
    rotateX: spread * 16,
    scale: 1 - d * 0.05,
    opacity: d > 2.5 ? clamp01(1 - (d - 2.5) / 0.5) : 1,
    dim: Math.min(d, 1.5) * 0.3,
  };
}

function usePose(depth: MotionValue<number>, enter: MotionValue<number>, vh: MotionValue<number>, i: number) {
  const inputs = [depth, enter, vh];
  const at = ([d, e, h]: number[]) => pose(d, e, i, h);
  return {
    y: useTransform(inputs, (v: number[]) => at(v).y),
    x: useTransform(inputs, (v: number[]) => at(v).x),
    rotate: useTransform(inputs, (v: number[]) => at(v).rotate),
    rotateX: useTransform(inputs, (v: number[]) => at(v).rotateX),
    scale: useTransform(inputs, (v: number[]) => at(v).scale),
    opacity: useTransform(inputs, (v: number[]) => at(v).opacity),
    dim: useTransform(inputs, (v: number[]) => at(v).dim),
  };
}

function FlipIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.4 6.2A5.6 5.6 0 0 0 3.1 4.7" />
      <path d="M2.6 9.8a5.6 5.6 0 0 0 10.3 1.5" />
      <path d="M2.9 1.9v3h3" />
      <path d="M13.1 14.1v-3h-3" />
    </svg>
  );
}

const face =
  "absolute inset-0 flex flex-col overflow-hidden rounded-[28px] border border-white/[0.09] [backface-visibility:hidden] [-webkit-backface-visibility:hidden]";
// buttons set their own horizontal padding
const pillSolid =
  "inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#f2efea] text-[15px] font-medium text-[#0b0b0b] transition-transform active:scale-[0.97]";
const pillLine =
  "inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/20 text-[15px] text-[#f2efea] transition-transform active:scale-[0.97]";
const label = "font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#8e8b86]";

function DeckCard({
  p,
  i,
  dealt,
  enter,
  vh,
  onFocusCard,
}: {
  p: Project;
  i: number;
  dealt: MotionValue<number>;
  enter: MotionValue<number>;
  vh: MotionValue<number>;
  onFocusCard: (i: number) => void;
}) {
  const depth = useTransform(dealt, (k) => i - k);
  const { y, x, rotate, rotateX, scale, opacity, dim } = usePose(depth, enter, vh, i);
  // the screenshot settles into focus as its card reaches the top
  const imgScale = useTransform(depth, (d) => 1 + clamp01(Math.abs(d)) * 0.1);
  const [front, setFront] = useState(i === 0);
  const [flipped, setFlipped] = useState(false);
  const notesId = useId();
  const host = p.live.replace(/^https?:\/\//, "").replace(/\/$/, "");

  useMotionValueEvent(depth, "change", (d) => {
    const isFront = d > -0.45 && d < 0.55;
    setFront(isFront);
    if (!isFront) setFlipped(false);
  });

  return (
    <motion.article
      aria-label={p.name}
      onFocus={() => !front && onFocusCard(i)}
      style={{ y, x, rotate, rotateX, scale, opacity, zIndex: N - i, transformPerspective: 1400, transformOrigin: "50% 80%", bottom: PEEK * 2 + 4 }}
      className="absolute inset-x-0 top-0 will-change-transform"
    >
      <motion.div
        className="relative h-full w-full"
        style={{ transformStyle: "preserve-3d", transformPerspective: 1600 }}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 170, damping: 22, mass: 0.9 }}
      >
        {/* Front: the product */}
        <div
          inert={flipped}
          className={`${face} bg-[#121212] shadow-[0_40px_80px_-32px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)]`}
        >
          <a href={p.live} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true" className="relative flex min-h-0 flex-1 flex-col">
            <span className="flex shrink-0 items-center gap-3 border-b border-white/[0.07] px-4 py-2.5">
              <span className="flex w-9 gap-1.5">
                <i className="h-2 w-2 rounded-full bg-white/15" />
                <i className="h-2 w-2 rounded-full bg-white/15" />
                <i className="h-2 w-2 rounded-full bg-white/15" />
              </span>
              <span className="mx-auto max-w-[70%] truncate rounded-md bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10.5px] text-[#8e8b86]">{host}</span>
              <span className="w-9" />
            </span>
            <span className="relative block min-h-24 flex-1 overflow-hidden bg-[#181818]">
              <motion.span style={{ scale: imgScale }} className="absolute inset-0 block">
                <Image src={p.image} alt="" fill sizes="(max-width: 1024px) 92vw, 520px" className="object-cover object-top" />
              </motion.span>
              <span className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-linear-to-t from-[#121212] to-transparent" />
            </span>
          </a>
          <div className="relative flex shrink-0 flex-col px-5 pt-2 pb-5">
            <p className={label}>{p.type}</p>
            <h3 className="font-display mt-2 text-[clamp(34px,10.5cqw,46px)] leading-[0.95] text-[#f2efea]">{p.name}</h3>
            <p className="deck-line mt-2.5 line-clamp-3 text-[15px] leading-[1.45] text-[#bfbab2]">{p.line}</p>
            <div className="mt-4 flex gap-2.5">
              <a href={p.live} target="_blank" rel="noreferrer" className={`${pillSolid} px-5`}>
                Live site <span aria-hidden="true">↗</span>
              </a>
              <button type="button" onClick={() => setFlipped(true)} aria-expanded={flipped} aria-controls={notesId} className={`${pillLine} px-5`}>
                <FlipIcon /> Case notes
              </button>
            </div>
          </div>
        </div>

        {/* Back: how it was built */}
        <div
          id={notesId}
          inert={!flipped}
          className={`${face} bg-[#141414] p-5 [transform:rotateY(180deg)] shadow-[0_40px_80px_-32px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)]`}
        >
          <span aria-hidden="true" className="pointer-events-none absolute -top-28 -right-28 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(255,74,28,0.2),transparent)]" />
          <div className="relative flex items-start justify-between gap-4">
            <div>
              <p className={label}>Case notes</p>
              <p className="font-display mt-2 text-[30px] leading-none text-[#f2efea]">{p.name}</p>
            </div>
            <button
              type="button"
              onClick={() => setFlipped(false)}
              aria-label="Back to preview"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/20 text-[#f2efea] transition-transform active:scale-95"
            >
              <FlipIcon />
            </button>
          </div>
          {/* scrolls if the notes are longer than the card; past the end, the page scrolls on */}
          <div className="relative mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%_-_28px),transparent)]">
            <div>
              <p className={label}>Problem</p>
              <p className="mt-1.5 text-[14.5px] leading-[1.55] text-[#cfcbc4]">{p.problem}</p>
            </div>
            <div>
              <p className={label}>What I built</p>
              <p className="mt-1.5 text-[14.5px] leading-[1.55] text-[#cfcbc4]">{p.build}</p>
            </div>
            <div>
              <p className={label}>Built with</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {p.stack.split(" · ").map((t) => (
                  <li key={t} className="rounded-full border border-white/10 px-2.5 py-1 font-mono text-[11px] text-[#bfbab2]">{t}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="relative mt-3 flex gap-2.5">
            <a href={p.code} target="_blank" rel="noreferrer" className={`${pillLine} flex-1 px-3`}>
              Source code <span aria-hidden="true">↗</span>
            </a>
            <a href={p.live} target="_blank" rel="noreferrer" className={`${pillSolid} px-3`}>
              Live site <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </motion.div>

      {/* cards waiting in the deck sit in shadow */}
      <motion.div aria-hidden="true" style={{ opacity: dim }} className="pointer-events-none absolute inset-0 rounded-[28px] bg-black" />
    </motion.article>
  );
}

function Bar({ p, i }: { p: MotionValue<number>; i: number }) {
  const scaleX = useTransform(p, (v) => turnAt(v, i));
  return (
    <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.12]">
      <motion.span style={{ scaleX }} className="absolute inset-0 origin-left rounded-full bg-[#f2efea]" />
    </span>
  );
}

export default function WorkDeck() {
  const wrap = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: wrap, offset: ["start start", "end end"] });
  const { scrollYProgress: arriving } = useScroll({ target: wrap, offset: ["start end", "start start"] });
  // a little weight, so the cards trail the finger instead of jumping with it
  const p = useSpring(scrollYProgress, { stiffness: 240, damping: 38, mass: 0.6, restDelta: 0.0005 });
  const dealt = useTransform(p, dealtAt);
  const enter = useTransform(arriving, (v) => smooth(clamp01(v)));
  const vh = useMotionValue(800);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const measure = () => vh.set(window.innerHeight);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [vh]);

  useMotionValueEvent(dealt, "change", (k) => setActive(Math.min(N - 1, Math.round(k))));

  const hint = useTransform(dealt, (k) => 1 - clamp01((k - (N - 2) - 0.15) / 0.5));
  const glow = useTransform(dealt, (k) => 0.35 + 0.5 * Math.sin(Math.PI * (k % 1)));

  /** Keyboard focus landing on a card that is still in the deck scrolls it to the top. */
  const goTo = (i: number) => {
    const el = wrap.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (el.offsetHeight - window.innerHeight) * restAt(i), behavior: "smooth" });
  };

  return (
    <div ref={wrap} className="relative" style={{ height: `${140 + (N - 1) * 80}svh` }}>
      <div className="sticky top-0 flex h-svh flex-col pt-[calc(env(safe-area-inset-top)+72px)] pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="relative min-h-0 flex-1" style={{ containerType: "size", containerName: "deck" }}>
          <motion.div
            aria-hidden="true"
            style={{ opacity: glow }}
            className="pointer-events-none absolute inset-x-[-25%] bottom-[-8%] h-[60%] bg-[radial-gradient(closest-side,rgba(255,74,28,0.22),transparent)]"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="flex items-end justify-between gap-6 pb-4" style={{ width: STAGE_W }}>
              <p className="font-display flex items-baseline text-[34px] leading-none text-[#f2efea]">
                <span className="sr-only">Project {active + 1} of {N}</span>
                <span aria-hidden="true" className="relative inline-block h-[1em] overflow-hidden">
                  <motion.span className="block" animate={{ y: `${-active}em` }} transition={{ type: "spring", stiffness: 300, damping: 30 }}>
                    {showcase.map((s) => (
                      <span key={s.no} className="block h-[1em] leading-none">{s.no}</span>
                    ))}
                  </motion.span>
                </span>
                <span aria-hidden="true" className="ml-2 text-[15px] tracking-normal text-[#6f6c67]">/ 0{N}</span>
              </p>
              <div aria-hidden="true" className="flex w-[44%] gap-1.5 pb-2">
                {showcase.map((s, i) => (
                  <Bar key={s.no} p={p} i={i} />
                ))}
              </div>
            </div>

            <div className="relative" style={{ width: STAGE_W, height: STAGE_H }}>
              {showcase.map((s, i) => (
                <DeckCard key={s.name} p={s} i={i} dealt={dealt} enter={enter} vh={vh} onFocusCard={goTo} />
              ))}
            </div>

            <motion.p style={{ opacity: hint }} aria-hidden="true" className="mt-3 flex items-center gap-2 text-[13px] text-[#8e8b86]">
              Scroll for the next project
              <motion.span animate={{ y: [0, 4, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>↓</motion.span>
            </motion.p>
          </div>
        </div>
      </div>
    </div>
  );
}
