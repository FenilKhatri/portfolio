"use client";

import { useRef, useState } from "react";
import { person } from "@/content/site";

export default function CopyAddress() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // no clipboard here (an old browser, or a page inside another app): the address is still there to select
    }
  };
  return (
    <button type="button" onClick={copy} className="link">
      <span aria-live="polite">{copied ? "Copied" : "Copy the address"}</span>
    </button>
  );
}
