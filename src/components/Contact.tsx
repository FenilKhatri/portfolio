"use client";

import { useRef, useState } from "react";
import { contact, person } from "@/content/site";
import { FlatKey, Still } from "./Flat";
import Headline from "./Headline";

function CopyAddress() {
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
    <button type="button" onClick={copy} className="cap min-h-11 min-w-[8.25rem] px-3.5">
      <span aria-live="polite">{copied ? "Copied" : "Copy address"}</span>
    </button>
  );
}

/** The closing screen mirrors the opening: same dusk, same key, and now it writes to Fenil. */
export default function Contact() {
  const links = [
    ["GitHub", person.github],
    ["LinkedIn", person.linkedin],
    ["Instagram", person.instagram],
    ["Résumé", person.resume],
    ["Source of this site", person.source],
  ];
  return (
    <section id="contact" data-stop="contact" data-panel="contact" aria-labelledby="contact-title" className="relative mt-[30svh] flex h-svh flex-col overflow-clip">
      <Still id="contact" during={["contact"]} />
      <div data-horizon className="relative z-0 px-(--pad) pt-[max(4.4rem,11svh)] pb-[1.5svh] text-center wide:pt-[max(5rem,13svh)]">
        <Headline id="contact-title" lines={[contact.heading]} className="mx-auto max-w-[2.6em] text-[min(25vw,14.5svh)] leading-[0.86] wide:max-w-none wide:text-[min(15.6vw,33svh)] low:text-[min(15.6vw,29svh)]" />
      </div>
      <div data-frame className="relative mx-[25%] flex-1 wide:absolute wide:top-[55%] wide:left-[38%] wide:mx-0 wide:h-[33%] wide:w-[24%]">
        <FlatKey label={`Email me at ${person.email}`} onPress={() => (window.location.href = `mailto:${person.email}`)} />
      </div>
      <div data-text className="relative z-2 mx-(--pad) mb-[calc(var(--bar)+0.6rem)] flex flex-col gap-4 wide:absolute wide:inset-x-(--pad) wide:bottom-[clamp(1.25rem,4.5svh,3rem)] wide:m-0 wide:flex-row wide:items-end wide:justify-between">
        <div className="flex max-w-[23rem] flex-col items-start gap-3 low:max-w-[18rem]">
          <p className="text-pretty leading-snug wide:text-[1.1875rem]">{contact.body}</p>
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5">
            <a href={`mailto:${person.email}`} className="link">
              {person.email}
            </a>
            <CopyAddress />
          </div>
        </div>
        <footer className="flex flex-col gap-1.5 wide:mr-[4.7rem] wide:items-end wide:text-right">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 wide:max-w-[22rem] wide:justify-end low:max-w-[13rem]">
            {links.map(([label, href]) => (
              <li key={label}>
                <a href={href} target="_blank" rel="noreferrer" className="link">
                  {label}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-[0.9375rem]">© {new Date().getFullYear()} Fenil Khatri, Surat</p>
        </footer>
      </div>
    </section>
  );
}
