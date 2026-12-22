"use client";

import { useEffect, useRef, useState } from "react";
import { person, sections } from "@/content/site";

/** The sections as a small keyboard over the whole screen, for upright screens. */
export default function Menu({ here }: { here: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // turned sideways the sections are in the header again
  useEffect(() => {
    const wide = window.matchMedia("(min-aspect-ratio: 1/1)");
    const close = () => wide.matches && setOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className="cap min-h-10 px-3.5 text-[0.9375rem] [--travel:0.2rem] wide:hidden">
        Menu
      </button>
      <dialog ref={dialog} aria-label="Menu" onClose={() => setOpen(false)} className="menu">
        <div className="flex items-center justify-between">
          <span className="key-type text-[1.0625rem]">{person.name}</span>
          <button type="button" onClick={() => setOpen(false)} className="cap min-h-10 px-3.5 text-[0.9375rem] [--travel:0.2rem]">
            Close
          </button>
        </div>
        <nav aria-label="Sections" className="menu-keys">
          {sections.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} onClick={() => setOpen(false)} data-down={here === s.id} aria-current={here === s.id ? "true" : undefined} className="cap menu-key" style={{ "--n": i } as React.CSSProperties}>
              <span className="text-[1.75rem] leading-none">{s.label}</span>
              <span className="menu-hint">{s.hint}</span>
            </a>
          ))}
        </nav>
        <div className="flex gap-3">
          <a href={person.resume} target="_blank" rel="noreferrer" className="cap flex-1">
            Résumé
          </a>
          <a href={`mailto:${person.email}`} className="cap cap-main flex-1">
            Email me
          </a>
        </div>
      </dialog>
    </>
  );
}
