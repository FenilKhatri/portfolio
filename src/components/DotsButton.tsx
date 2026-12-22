"use client";

import { store, usePage } from "@/swarm/store";

/** Turns him into dots and back. Only there where the dots can be drawn. */
export default function DotsButton() {
  const dots = usePage((s) => s.dots);
  return (
    <button type="button" onClick={() => store.set({ dots: !dots })} className="chip dots-button">
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeDasharray={dots ? "59.7" : "0 4.264"} />
      </svg>
      <span>{dots ? "Back to the photo" : "Turn me into dots"}</span>
    </button>
  );
}
