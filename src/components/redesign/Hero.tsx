"use client";

import dynamic from "next/dynamic";
import { getImageProps } from "next/image";
import { motion, MotionConfig, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { hero } from "@/data/hero";
import { detectQuality } from "./hero-scene/quality";
import type { Quality } from "./hero-scene/quality";
import { useMedia } from "./useMedia";

/** The 3D scene loads in its own chunk, after the page is interactive. */
const HeroCanvas = dynamic(() => import("./hero-scene/HeroCanvas"), { ssr: false });

const ease = [0.16, 1, 0.3, 1] as const;
const INTRO = 1.5; // the opening curtain lifts after this many seconds
/** Side-by-side layout. Must match the `hero-wide` variant in globals.css. */
const WIDE_QUERY = "(min-width: 1024px) and (min-aspect-ratio: 11/10)";

let quality: Quality | null = null;
const getQuality = () => (quality ??= detectQuality());
const noSubscribe = () => () => undefined;

/** Pre-rendered stills of the scene: under it while it loads, and instead of it with reduced motion or no WebGL. */
function Poster() {
  const common = { alt: "", fill: true, sizes: "100vw", loading: "eager" as const };
  const { props: { srcSet: wideSet } } = getImageProps({ ...common, src: "/images/hero/poster-wide.webp" });
  const { props: { srcSet: tabletSet } } = getImageProps({ ...common, src: "/images/hero/poster-tablet.webp" });
  const { props: { srcSet: tallSet, ...img } } = getImageProps({ ...common, src: "/images/hero/poster-tall.webp" });
  return (
    <picture>
      <source media={WIDE_QUERY} srcSet={wideSet} />
      <source media="(min-width: 640px)" srcSet={tabletSet} />
      <source srcSet={tallSet} />
      <img
        {...img}
        alt=""
        fetchPriority="high"
        // stacked layouts pin the laptop to the top of the screen, so the still is pinned there too
        className="object-cover object-top hero-wide:object-center"
      />
    </picture>
  );
}

export default function Hero() {
  const reduce = useReducedMotion();
  const wide = useMedia(WIDE_QUERY, true);
  const tier = useSyncExternalStore(noSubscribe, getQuality, () => null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const [introAt] = useState(() => performance.now() + INTRO * 1000);
  const ref = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  // stacked layout: the band between the menu bar and the copy, as shares of the hero's height
  const [band, setBand] = useState<{ top: number; bottom: number } | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  // with reduced motion nothing drifts on scroll; both start from the same value, so server and client agree
  const copyY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "-22%"]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, reduce ? 1 : 0]);

  useEffect(() => {
    const section = ref.current;
    const block = copy.current;
    if (!section || !block) return;
    const ro = new ResizeObserver(() => {
      const h = section.offsetHeight || 1;
      setBand({ top: 84 / h, bottom: Math.max(block.offsetTop - 12, 160) / h });
    });
    ro.observe(section);
    ro.observe(block);
    return () => ro.disconnect();
  }, []);

  // pause the 3D scene while the hero is off-screen
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setActive(entry.isIntersecting), { rootMargin: "80px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // The same initial state renders on the server and the client; MotionConfig below skips the movement
  // for reduced-motion visitors (they get a short fade), and only the timing depends on the setting.
  const delay = (d: number) => (reduce ? 0.1 : INTRO + d);
  const rise = (d: number) => ({ initial: { y: "110%" }, animate: { y: "0%" }, transition: { duration: 1.1, delay: delay(d), ease } });
  const fadeIn = (d: number) => ({ initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay: delay(d), ease } });

  return (
    <section ref={ref} id="home" aria-label="Introduction" className="relative isolate overflow-hidden">
      {/* the scene, full-bleed behind the copy */}
      <motion.div aria-hidden="true" style={{ opacity: fade }} className="absolute inset-0 -z-10">
        <Poster />
        {tier && tier !== "static" && (
          // fades in over the still once it has drawn; fades out again if the browser drops the 3D context
          <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`}>
            <HeroCanvas quality={tier} wide={wide} band={band} scroll={scrollYProgress} active={active} introAt={introAt} onReady={() => setReady(true)} onLost={() => setReady(false)} />
          </div>
        )}
        {/* keeps the copy readable over the scene */}
        <div data-scrim className="absolute inset-x-0 bottom-0 h-[64%] bg-linear-to-t from-[#0b0b0b] via-[#0b0b0b]/85 to-transparent hero-wide:hidden" />
        <div data-scrim className="absolute inset-y-0 left-0 hidden w-[58%] bg-linear-to-r from-[#0b0b0b]/80 via-[#0b0b0b]/35 to-transparent hero-wide:block" />
        <div data-scrim className="absolute inset-x-0 bottom-0 h-40 bg-linear-to-t from-[#0b0b0b] to-transparent" />
      </motion.div>

      <MotionConfig reducedMotion="user">
      <motion.div
        style={{ y: copyY }}
        className="relative mx-auto flex min-h-svh max-w-page flex-col justify-end px-5 pt-[max(46svh,20rem)] pb-8 sm:px-10 sm:pb-10 hero-wide:justify-center hero-wide:pt-28"
      >
        <div ref={copy} className="flex max-w-xl flex-col sm:max-w-2xl hero-wide:max-w-[46%]">
          <motion.div {...fadeIn(0)} className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 sm:mb-7">
            <span className="glass-chip inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.75rem] text-[#e7e3dc]">
              <span aria-hidden="true" className="relative flex h-1.5 w-1.5">
                <span className="absolute inset-0 rounded-full bg-emerald-400/70 motion-safe:animate-ping" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              {hero.status}
            </span>
            <span className="font-mono text-[0.6875rem] uppercase tracking-[0.2em] text-[#8e8b86]">{hero.title}</span>
          </motion.div>

          <h1 className="font-display leading-[0.92]">
            <span className="block overflow-hidden pb-[0.08em]">
              <motion.span
                {...rise(0)}
                className="block bg-linear-to-b from-[#fbf8f3] via-[#e9e4dc] to-[#8f8a83] bg-clip-text text-[15.5vw] text-transparent sm:text-[min(11vw,6.75rem)] hero-wide:text-[min(7.4vw,7.25rem)]"
              >
                {hero.name}
              </motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.1em]">
              <motion.span {...rise(0.09)} className="block text-[7.6vw] sm:text-[min(5.4vw,3.4rem)] hero-wide:text-[min(3.9vw,3.8rem)]">
                <span className="text-accent">{hero.role[0]}</span>{" "}
                <span className="bg-linear-to-b from-[#f2efea] to-[#9d9890] bg-clip-text text-transparent">{hero.role[1]}</span>
              </motion.span>
            </span>
          </h1>

          <motion.p {...fadeIn(0.3)} className="font-serif-i mt-5 max-w-md text-[1.45rem] leading-[1.15] text-[#e7e3dc] sm:mt-7 sm:text-[1.75rem] hero-wide:text-[2rem]">
            {hero.statement}
          </motion.p>
          <motion.p {...fadeIn(0.4)} className="mt-3 max-w-md text-[0.9375rem] leading-relaxed text-[#a9a6a0] sm:mt-4 sm:text-base">
            {hero.intro}
          </motion.p>

          <motion.div {...fadeIn(0.52)} className="mt-7 grid grid-cols-2 gap-2.5 sm:mt-9 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
            <a href="#work" className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-[#f2efea] px-4 text-[0.9375rem] font-medium text-[#0b0b0b] transition hover:bg-accent sm:min-h-13 sm:px-7">
              Explore my work <span aria-hidden="true" className="hidden transition group-hover:translate-x-1 sm:inline">→</span>
            </a>
            <a href="#contact" className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-full border border-white/20 bg-white/[0.03] px-4 text-[0.9375rem] text-[#f2efea] backdrop-blur-sm transition hover:border-white/60 sm:min-h-13 sm:px-7">
              <span aria-hidden="true" className="hidden h-6 w-6 place-items-center rounded-full border border-white/25 text-[0.7rem] transition group-hover:border-accent group-hover:text-accent sm:grid">↓</span>
              Let&rsquo;s connect
            </a>
          </motion.div>
        </div>

        <motion.dl {...fadeIn(0.66)} className="mt-10 hidden max-w-xl grid-cols-3 gap-5 border-t border-white/10 pt-5 sm:grid hero-wide:absolute hero-wide:right-auto hero-wide:bottom-10 hero-wide:left-10 hero-wide:mt-0 hero-wide:w-[min(46%,40rem)]">
          {hero.meta.map((m) => (
            <div key={m.k} className="flex flex-col gap-1.5">
              <dt className="font-mono text-[0.625rem] uppercase tracking-[0.2em] text-[#7e7b76]">{m.k}</dt>
              <dd className="text-sm text-[#e7e3dc]">{m.v}</dd>
            </div>
          ))}
        </motion.dl>

        {/* scroll cue */}
        <motion.a
          href="#about"
          {...fadeIn(0.8)}
          aria-label="Scroll to About"
          className="absolute right-6 bottom-10 hidden flex-col items-center gap-3 text-[#8e8b86] transition hover:text-white hero-wide:flex"
        >
          <span className="font-mono text-[0.625rem] uppercase tracking-[0.25em] [writing-mode:vertical-rl]">Scroll</span>
          <span aria-hidden="true" className="flex h-8 w-5 justify-center rounded-full border border-current pt-1.5">
            <span className="h-1.5 w-0.5 rounded-full bg-current motion-safe:animate-bounce" />
          </span>
        </motion.a>
      </motion.div>
      </MotionConfig>
    </section>
  );
}
