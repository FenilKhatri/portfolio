"use client";

import { useEffect, useRef, useState } from "react";
import { person, sections } from "@/content/site";

/** The sections over the whole screen, for phones. */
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
    const wide = window.matchMedia("(min-width: 56rem), (max-height: 32rem) and (min-aspect-ratio: 7/5)");
    const close = () => wide.matches && setOpen(false);
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  const go = (id: string) => {
    setOpen(false);
    // the page is out of sight right now, so it can jump
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    window.history.replaceState(null, "", `#${id}`);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className="chip menu-button">
        Menu
      </button>
      <dialog ref={dialog} aria-label="Menu" onClose={() => setOpen(false)} className="menu">
        <div className="menu-head">
          <span>{person.name}</span>
          <button type="button" onClick={() => setOpen(false)} className="chip">
            Close
          </button>
        </div>
        <nav aria-label="Sections in the menu">
          <ul>
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    go(s.id);
                  }}
                  aria-current={here === s.id ? "true" : undefined}
                >
                  <span className="display">{s.label}</span>
                  <span>{here === s.id ? "You are here" : s.hint}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="row">
          <a href={person.resume} target="_blank" rel="noreferrer" className="button">
            Open my résumé
          </a>
          <a href={`mailto:${person.email}`} className="link">
            Email me
          </a>
        </div>
      </dialog>
    </>
  );
}
