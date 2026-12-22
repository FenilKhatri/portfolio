"use client";

import { person, sections } from "@/content/site";
import { usePage } from "@/swarm/store";
import Menu from "./Menu";
import TopButton from "./TopButton";

/** Always in reach: who this is and every section by name. */
export default function Header() {
  const here = usePage((s) => s.here);
  return (
    <header>
      <a href="#projects" className="button skip-link">
        Skip to the projects
      </a>
      <div className="header">
        <a href="#top" className="header-name">
          {person.name}
        </a>
        <nav aria-label="Sections" className="header-sections">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} aria-current={here === s.id ? "true" : undefined}>
              {s.label}
            </a>
          ))}
        </nav>
        <Menu here={here} />
      </div>
      <TopButton />
    </header>
  );
}
