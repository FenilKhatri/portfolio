"use client";

import { usePage } from "@/swarm/store";

/** Back to the first screen. The ring around it fills as the visitor reads on. */
export default function TopButton() {
  const away = usePage((s) => s.here !== "top");
  return (
    <a href="#top" aria-label="Back to top" data-on={away} className="top-button">
      <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor">
        <circle cx="24" cy="24" r="22.5" pathLength="1" />
        <path d="M24 32V17M17 23.5l7-7 7 7" />
      </svg>
    </a>
  );
}
