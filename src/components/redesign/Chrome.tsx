"use client";

import Lenis from "lenis";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { contact } from "@/data/contact";
import { profile } from "@/data/profile";
import { useFinePointer } from "./useMedia";

/* ---------- Smooth scroll ---------- */
/** The running smooth scroller, so other controls can glide with it. */
let smoothScroller: Lenis | null = null;

export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ duration: 1.15, anchors: { offset: -20 }, smoothWheel: true });
    smoothScroller = lenis;
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
      smoothScroller = null;
    };
  }, []);
  return null;
}

/* ---------- Back to top: bottom right, once the hero is behind you; the ring fills as you scroll ---------- */
export function BackToTop() {
  const reduce = useReducedMotion();
  const { scrollY, scrollYProgress } = useScroll();
  const [show, setShow] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setShow(y > window.innerHeight * 0.8));

  const up = () => {
    if (smoothScroller) smoothScroller.scrollTo(0, { duration: 1.4 });
    else window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    // keyboard users continue from the top of the page, not from a button that is about to disappear
    const home = document.getElementById("home");
    home?.setAttribute("tabindex", "-1");
    home?.focus({ preventScroll: true });
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          key="back-to-top"
          type="button"
          onClick={up}
          aria-label="Back to top"
          data-cursor="Top"
          initial={reduce ? false : { opacity: 0, scale: 0.6, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, y: 16 }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          whileTap={{ scale: 0.9 }}
          className="glass group fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-70 grid h-12 w-12 place-items-center rounded-full text-[#f2efea] outline-offset-4 focus-visible:outline-2 focus-visible:outline-accent sm:right-6 sm:bottom-6"
        >
          <svg aria-hidden="true" viewBox="0 0 48 48" className="pointer-events-none absolute inset-0 h-full w-full -rotate-90">
            <circle cx="24" cy="24" r="22" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1.5" />
            <motion.circle cx="24" cy="24" r="22" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" style={{ pathLength: scrollYProgress }} />
          </svg>
          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/* ---------- Custom cursor: dot + trailing ring, grows on links ---------- */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.querySelector(".rd");
    root?.classList.add("has-cursor");
    let x = -100, y = -100, rx = -100, ry = -100, scale = 1, ts = 1, raf = 0;

    const move = (e: PointerEvent) => {
      x = e.clientX; y = e.clientY;
      const el = (e.target as HTMLElement).closest<HTMLElement>("a, button, [data-cursor]");
      ts = el ? 2.6 : 1;
      if (label.current) label.current.textContent = el?.dataset.cursor ?? "";
    };
    const loop = () => {
      rx += (x - rx) * 0.16; ry += (y - ry) * 0.16; scale += (ts - scale) * 0.18;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) scale(${scale})`;
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener("pointermove", move);
    raf = requestAnimationFrame(loop);
    return () => {
      root?.classList.remove("has-cursor");
      window.removeEventListener("pointermove", move);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-90 hidden [@media(pointer:fine)]:block">
      <div ref={ring} className="absolute -top-5 -left-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/50 mix-blend-difference">
        <span ref={label} className="font-mono text-[5px] uppercase tracking-widest text-white" />
      </div>
      <div ref={dot} className="absolute -top-[3px] -left-[3px] h-1.5 w-1.5 rounded-full bg-accent" />
    </div>
  );
}

/* ---------- Live local time ---------- */
export function Clock() {
  const [now, setNow] = useState<string>("");
  useEffect(() => {
    const fmt = () =>
      new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
    const id = setInterval(() => setNow(fmt()), 1000);
    const first = setTimeout(() => setNow(fmt()), 0);
    return () => { clearInterval(id); clearTimeout(first); };
  }, []);
  return <span suppressHydrationWarning>{now || "--:--:--"} IST</span>;
}

/* ---------- ⌘K command menu ---------- */
type Cmd = { group: string; label: string; hint: string; run: () => void };

export function CommandMenu() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const fine = useFinePointer();

  const go = useCallback((id: string) => {
    setOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const cmds: Cmd[] = useMemo(
    () => [
      { group: "Navigate", label: "Home", hint: "↵", run: () => go("home") },
      { group: "Navigate", label: "About", hint: "↵", run: () => go("about") },
      { group: "Navigate", label: "Case studies", hint: "↵", run: () => go("work") },
      { group: "Navigate", label: "Principles", hint: "↵", run: () => go("principles") },
      { group: "Navigate", label: "Skills", hint: "↵", run: () => go("skills") },
      { group: "Navigate", label: "Experience", hint: "↵", run: () => go("experience") },
      { group: "Navigate", label: "Contact", hint: "↵", run: () => go("contact") },
      {
        group: "Actions", label: "Copy email address", hint: "⌘C", run: () => {
          navigator.clipboard?.writeText(contact.email);
          toast.success("Email copied", { description: contact.email });
          setOpen(false);
        },
      },
      { group: "Actions", label: "Download résumé", hint: "↗", run: () => { window.open(profile.resumeURL, "_blank"); setOpen(false); } },
      { group: "Links", label: "GitHub", hint: "↗", run: () => { window.open(contact.github, "_blank"); setOpen(false); } },
      { group: "Links", label: "LinkedIn", hint: "↗", run: () => { window.open(contact.linkedin, "_blank"); setOpen(false); } },
    ],
    [go]
  );

  const list = cmds.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-command-menu", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-command-menu", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => { setQ(""); setActive(0); if (fine) inputRef.current?.focus(); }, 0);
    return () => clearTimeout(t);
  }, [open, fine]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-95 flex items-start justify-center bg-black/60 px-3 pt-[max(5rem,12vh)] backdrop-blur-sm sm:px-4 sm:pt-[18vh]"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Command menu"
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? false : { y: 16, scale: 0.98, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 8, scale: 0.98, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg overflow-hidden rounded-xl border border-white/10 bg-[#121212]/95 shadow-2xl"
          >
            <label htmlFor="cmdk" className="sr-only">Search commands</label>
            <input
              id="cmdk"
              ref={inputRef}
              value={q}
              onChange={(e) => { setQ(e.target.value); setActive(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, list.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
                if (e.key === "Enter") list[active]?.run();
              }}
              placeholder={fine ? "Type a command or search…" : "Search…"}
              className="w-full border-b border-white/10 bg-transparent px-5 py-4 text-[0.9375rem] text-[#f2efea] outline-none placeholder:text-[#7e7b76]"
            />
            <ul className="max-h-[60svh] overflow-y-auto overscroll-contain p-2 sm:max-h-80" role="listbox" aria-label="Commands">
              {list.map((c, i) => (
                <li key={c.label} role="option" aria-selected={i === active}>
                  {(i === 0 || list[i - 1].group !== c.group) && (
                    <span className="block px-3 pt-3 pb-1 font-mono text-[0.625rem] uppercase tracking-[0.18em] text-[#7e7b76]">{c.group}</span>
                  )}
                  <button
                    onMouseEnter={() => setActive(i)}
                    onClick={c.run}
                    className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-[0.9375rem] sm:min-h-0 sm:text-sm ${i === active ? "bg-white/8 text-white" : "text-[#c9c5be]"}`}
                  >
                    {c.label}
                    <kbd className="font-mono text-[0.6875rem] text-[#7e7b76]">{c.hint}</kbd>
                  </button>
                </li>
              ))}
              {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-[#7e7b76]">No results</li>}
            </ul>
            <div className="hidden justify-between border-t border-white/10 px-4 py-2.5 [@media(pointer:fine)]:flex font-mono text-[0.625rem] uppercase tracking-widest text-[#7e7b76]">
              <span>↑↓ navigate · ↵ select</span><span>esc close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
