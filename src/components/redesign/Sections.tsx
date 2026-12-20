"use client";

import { toast } from "sonner";
import { capabilities, jobs, principles } from "@/data/redesign";
import { contact } from "@/data/contact";
import { MaskLines, Reveal } from "./Reveal";
import { SectionHead } from "./Work";

export function Principles() {
  return (
    <section id="principles" className="mx-auto flex max-w-350 flex-col gap-14 px-5 pt-36 sm:px-10 lg:pt-48">
      <SectionHead index="02" label="Approach" title="How I" accent="build." aside="The habits behind the work — the same ones I bring to a team on day one." />
      <div className="grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 md:grid-cols-2">
        {principles.map((p, i) => (
          <Reveal key={p.k} delay={i * 0.06} y={30} className="group flex h-full flex-col gap-10 bg-[#0b0b0b] p-8 transition-colors hover:bg-[#111] lg:p-10">
            <span className="font-mono text-xs text-accent">{p.k}</span>
            <div className="flex flex-col gap-3">
              <h3 className="font-display text-3xl leading-tight lg:text-4xl">{p.title}</h3>
              <p className="max-w-md text-[15px] leading-relaxed text-[#a9a6a0]">{p.body}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Capabilities() {
  return (
    <section className="mx-auto flex max-w-350 flex-col gap-14 px-5 pt-36 sm:px-10 lg:pt-48">
      <SectionHead index="03" label="Capabilities" title="What I" accent="do." />
      <ul className="border-t border-white/10">
        {capabilities.map((c, i) => (
          <li key={c.title} className="border-b border-white/10">
            <Reveal delay={i * 0.05} y={24} className="grid gap-4 py-8 md:grid-cols-12 md:items-baseline">
              <span className="font-mono text-xs text-[#7e7b76] md:col-span-1">0{i + 1}</span>
              <h3 className="font-display text-3xl md:col-span-4 lg:text-[40px]">{c.title}</h3>
              <p className="text-[15px] leading-relaxed text-[#a9a6a0] md:col-span-4">{c.body}</p>
              <ul className="flex flex-wrap gap-2 md:col-span-3 md:justify-end">
                {c.tags.map((t) => <li key={t} className="rounded-full border border-white/10 px-3 py-1 font-mono text-[11px] text-[#bfbab2]">{t}</li>)}
              </ul>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Experience() {
  return (
    <section id="experience" className="mx-auto flex max-w-350 flex-col gap-14 px-5 pt-36 sm:px-10 lg:pt-48">
      <SectionHead index="04" label="Experience" title="Where I've" accent="shipped." />
      <ol className="border-t border-white/10">
        {jobs.map((j, i) => (
          <li key={j.org} className="border-b border-white/10">
            <Reveal delay={i * 0.05} y={24} className="grid gap-3 py-8 md:grid-cols-12 md:items-baseline">
              <span className={`font-mono text-[11px] uppercase tracking-[0.16em] md:col-span-3 ${j.current ? "text-accent" : "text-[#7e7b76]"}`}>
                {j.current && <span className="mr-2 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-accent align-middle" />}{j.when}
              </span>
              <span className="font-display text-3xl md:col-span-4 lg:text-[36px]">{j.org}</span>
              <span className="text-[15px] leading-relaxed text-[#a9a6a0] md:col-span-5">{j.what}</span>
            </Reveal>
          </li>
        ))}
      </ol>
      <Reveal className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#7e7b76]">
        Education — B.E., S. P. B. Patel Engineering College · 2022 — 2026
      </Reveal>
    </section>
  );
}

export function Contact() {
  const copy = () => {
    navigator.clipboard?.writeText(contact.email);
    toast.success("Email copied", { description: contact.email });
  };
  return (
    <section id="contact" className="relative mx-auto flex max-w-350 flex-col gap-12 overflow-hidden px-5 pt-44 pb-12 sm:px-10 lg:pt-56">
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/2 h-[60vh] w-[80vw] -translate-x-1/2 rounded-full bg-accent/10 blur-[140px]" />
      <Reveal y={20} className="relative font-mono text-[11px] uppercase tracking-[0.2em] text-[#7e7b76]">
        <span className="text-accent">05</span> / Contact
      </Reveal>
      <h2 className="font-display relative text-[15vw] leading-[0.9] lg:text-[168px]">
        <MaskLines lines={["Have a product", <span key="a">in mind? <span className="font-serif-i text-accent">Let&rsquo;s talk.</span></span>]} />
      </h2>
      <Reveal className="relative flex flex-col gap-8 border-t border-white/10 pt-8 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <a href={`mailto:${contact.email}`} className="inline-flex min-h-14 items-center gap-3 rounded-full bg-[#f2efea] px-8 text-base font-medium text-[#0b0b0b] transition hover:bg-accent">
            Start a conversation →
          </a>
          <button onClick={copy} className="inline-flex min-h-14 items-center rounded-full border border-white/20 px-6 font-mono text-xs text-[#d6d2cb] hover:border-white/60">
            {contact.email} <span className="ml-3 text-[#7e7b76]">copy</span>
          </button>
        </div>
        <nav aria-label="Social" className="flex flex-wrap gap-7 text-sm">
          <a href={contact.github} target="_blank" rel="noreferrer" className="text-[#a9a6a0] hover:text-white">GitHub ↗</a>
          <a href={contact.linkedin} target="_blank" rel="noreferrer" className="text-[#a9a6a0] hover:text-white">LinkedIn ↗</a>
          <a href="https://instagram.com/fenil_khatri_913" target="_blank" rel="noreferrer" className="text-[#a9a6a0] hover:text-white">Instagram ↗</a>
        </nav>
      </Reveal>
      <footer className="relative mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 font-mono text-[11px] uppercase tracking-[0.16em] text-[#7e7b76]">
        <span>© {new Date().getFullYear()} Fenil Khatri — Designed & engineered in-house</span>
        <span className="hidden sm:inline">Press <kbd className="rounded border border-white/20 px-1.5 py-0.5">⌘K</kbd> to navigate</span>
        <a href="https://github.com/FenilKhatri/portfolio" target="_blank" rel="noreferrer" className="hover:text-white">View source ↗</a>
      </footer>
    </section>
  );
}
