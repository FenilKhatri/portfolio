"use client";

import { person, sections } from "@/content/site";
import type { StopId } from "@/stage/score";
import { stage, useStage } from "@/stage/store";

/** Which section of the page a stop belongs to. */
const sectionOf: Record<StopId, (typeof sections)[number]["id"] | ""> = {
  top: "",
  intro: "work",
  travelbharat: "work",
  eldernest: "work",
  freshmart: "work",
  interface: "stack",
  server: "stack",
  data: "stack",
  delivery: "stack",
  about: "about",
  model: "about",
  slices: "about",
  speed: "about",
  intent: "about",
  infolabz: "path",
  brainybeam: "path",
  unified: "path",
  prestious: "path",
  upmetrics: "path",
  contact: "contact",
};

function LightSwitch() {
  const lights = useStage((s) => s.lights);
  return (
    <button
      type="button"
      aria-pressed={lights}
      aria-label="Lights"
      title={lights ? "Switch the lights off" : "Switch the lights on"}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        stage.lights(!lights, { x: r.left + r.width / 2, y: r.bottom + 40 });
      }}
      className="cap size-10 min-h-0 p-0 [--travel:0.2rem]"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        {lights ? (
          <path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z" />
        ) : (
          <>
            <circle cx="12" cy="12" r="4.1" />
            <path d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.2 1.2M17.2 17.2l1.2 1.2M18.4 5.6l-1.2 1.2M6.8 17.2l-1.2 1.2" />
          </>
        )}
      </svg>
    </button>
  );
}

/** Name and light switch on top; the sections as a row of keys, in thumb's reach on phones. */
export default function Header() {
  const here = useStage((s) => sectionOf[s.next]);
  return (
    <header>
      <a href="#work" className="cap cap-main fixed top-3 left-3 z-50 -translate-y-24 focus:translate-y-0">
        Skip to the work
      </a>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 flex items-center justify-between px-(--pad) pt-[max(0.9rem,env(safe-area-inset-top))]">
        <a href="#top" className="key-type pointer-events-auto py-2 text-[1.0625rem]">
          {person.name}
        </a>
        <div className="pointer-events-auto">
          <LightSwitch />
        </div>
      </div>
      <nav
        aria-label="Sections"
        className="fixed inset-x-0 bottom-0 z-10 flex justify-center gap-[1.6vw] px-2.5 pb-[max(0.55rem,env(safe-area-inset-bottom))] sm:gap-2 wide:inset-x-auto wide:top-[0.95rem] wide:right-[calc(var(--pad)+3.4rem)] wide:bottom-auto wide:px-0 wide:pb-0"
      >
        {sections.map((s) => (
          <a key={s.id} href={`#${s.id}`} data-down={here === s.id} aria-current={here === s.id ? "true" : undefined} className="cap min-h-11 flex-auto px-0 text-[0.9375rem] [--travel:0.22rem] sm:flex-none sm:px-4 wide:min-h-10">
            {s.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
