"use client";

import Image from "next/image";
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import { useFinePointer, useMedia } from "../useMedia";

const SRC = "/images/profile/image.png";
const SIZES = "(max-width: 768px) 92vw, (max-width: 1280px) 42vw, 32vw";
/** Colour circle radius, as a share of the frame's width. */
const REVEAL = 0.34;

/* The orbit ring: an ellipse whose upper half passes behind the photo and lower half in front. */
const CX = 50;
const CY = 70;
const RX = 56;
const RY = 13;
const TILT = -18;
const upper = `M ${CX - RX} ${CY} A ${RX} ${RY} 0 0 1 ${CX + RX} ${CY}`;
const lower = `M ${CX + RX} ${CY} A ${RX} ${RY} 0 0 1 ${CX - RX} ${CY}`;
const orbit = `${upper} A ${RX} ${RY} 0 0 1 ${CX - RX} ${CY}`;

function Ring({ half, moving }: { half: "back" | "front"; moving: boolean }) {
  const id = `about-ring-${half}`;
  return (
    <svg aria-hidden="true" viewBox="0 0 100 125" className={`pointer-events-none absolute -inset-[13%] h-[126%] w-[126%] overflow-visible ${half === "back" ? "z-0" : "z-20"}`}>
      <defs>
        <linearGradient id={`${id}-stroke`} gradientUnits="userSpaceOnUse" x1={CX - RX} y1={CY} x2={CX + RX} y2={CY}>
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.35" stopColor="#fff" stopOpacity={half === "front" ? 0.85 : 0.35} />
          <stop offset="0.75" stopColor="#ffb39c" stopOpacity={half === "front" ? 0.9 : 0.3} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#ff8a66" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ff4a1c" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <rect x={-20} y={half === "back" ? -20 : CY} width={140} height={half === "back" ? CY + 20 : 125} />
        </clipPath>
      </defs>
      <g transform={`rotate(${TILT} ${CX} ${CY})`}>
        <path d={half === "back" ? upper : lower} fill="none" stroke={`url(#${id}-stroke)`} strokeWidth={0.45} />
        <g clipPath={`url(#${id}-clip)`}>
          <g transform={moving ? undefined : `translate(${CX + RX * 0.62} ${CY + RY * 0.78})`}>
            <circle r={4.5} fill={`url(#${id}-glow)`} />
            <circle r={0.9} fill="#fff" />
            {moving && <animateMotion dur="8s" repeatCount="indefinite" path={orbit} />}
          </g>
        </g>
      </g>
    </svg>
  );
}

/**
 * Fenil's photo in black and white. Colour comes back only in a soft circle around
 * the cursor (or under a finger), the frame tilts a little toward the pointer, and
 * an orbit ring with a travelling spark passes behind and in front of it.
 */
export default function Portrait() {
  const fine = useFinePointer();
  const reduce = useMedia("(prefers-reduced-motion: reduce)", false);
  const frame = useRef<HTMLDivElement>(null);
  const fadeTimer = useRef<number | undefined>(undefined);

  const x = useMotionValue(50);
  const y = useMotionValue(40);
  const radius = useSpring(0, { stiffness: 150, damping: 22 });
  const mask = useMotionTemplate`radial-gradient(circle ${radius}px at ${x}% ${y}%, #000 0%, #000 42%, transparent 100%)`;
  const tiltX = useSpring(0, { stiffness: 120, damping: 16 });
  const tiltY = useSpring(0, { stiffness: 120, damping: 16 });
  const shiftX = useTransform(tiltY, (v) => v * -1.4);
  const shiftY = useTransform(tiltX, (v) => v * 1.4);

  useEffect(() => () => window.clearTimeout(fadeTimer.current), []);

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    x.set(px * 100);
    y.set(py * 100);
    return { px, py, width: r.width };
  };
  const open = (width: number) => {
    window.clearTimeout(fadeTimer.current);
    radius.set(width * REVEAL);
  };
  const close = () => {
    radius.set(0);
    tiltX.set(0);
    tiltY.set(0);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" && e.buttons === 0) return;
    const { px, py, width } = track(e);
    if (e.pointerType !== "touch") {
      open(width);
      if (!reduce) {
        tiltX.set((0.5 - py) * 9);
        tiltY.set((px - 0.5) * 11);
      }
    }
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;
    open(track(e).width);
  };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;
    // a tap leaves the colour up for a moment
    fadeTimer.current = window.setTimeout(close, 1100);
  };

  return (
    <figure className="relative mx-auto w-full max-w-md xl:max-w-none">
      <div className="relative" style={{ perspective: 1200 }}>
        <motion.div style={{ rotateX: tiltX, rotateY: tiltY }} className="relative">
          <div aria-hidden="true" className="absolute -inset-8 rounded-full bg-accent/10 blur-3xl" />
          <Ring half="back" moving={!reduce} />
          <div
            ref={frame}
            onPointerMove={onMove}
            onPointerEnter={(e) => e.pointerType !== "touch" && open(e.currentTarget.getBoundingClientRect().width)}
            onPointerLeave={(e) => e.pointerType !== "touch" && close()}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerCancel={close}
            data-cursor="Colour"
            className="relative z-10 aspect-4/5 touch-pan-y overflow-hidden rounded-[2rem] border border-white/10 bg-[#141414] shadow-[0_50px_100px_-50px_rgba(0,0,0,0.95)]"
          >
            <motion.div style={{ x: shiftX, y: shiftY }} className="absolute inset-0 origin-[24%_40%] scale-[1.22]">
              <Image src={SRC} alt="Fenil Khatri leaning on a wall, arms crossed" fill sizes={SIZES} className="object-cover object-[0%_40%] brightness-90 contrast-[1.08] grayscale" />
              <motion.div aria-hidden="true" className="absolute inset-0" style={{ maskImage: mask, WebkitMaskImage: mask }}>
                <Image src={SRC} alt="" fill sizes={SIZES} className="object-cover object-[0%_40%]" />
              </motion.div>
            </motion.div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[2rem] bg-[radial-gradient(120%_85%_at_50%_10%,transparent_55%,rgba(11,11,11,0.6))]" />
          </div>
          <Ring half="front" moving={!reduce} />
        </motion.div>
      </div>
      <figcaption className="mt-6 text-center font-mono text-[0.6875rem] tracking-widest text-[#7e7b76]">
        {fine ? "( hover to see it in colour )" : "( touch to see it in colour )"}
      </figcaption>
    </figure>
  );
}
