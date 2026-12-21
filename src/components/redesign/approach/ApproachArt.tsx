"use client";

import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import type { ReactNode } from "react";

/*
 * One small drawing per principle, in the spot where the reference card shows a screenshot.
 * `on` replays the drawing (when its card comes to the centre); `off` is a quiet, finished state.
 */

const EASE = [0.16, 1, 0.3, 1] as const;
const ACCENT = "#ff4a1c";
const LINE = "#34332f";
const MUTED = "#8e8b86";
const BONE = "#e7e3dc";
const mono = { fontFamily: "var(--font-jetbrains), ui-monospace, monospace" };

const draw = (delay = 0, duration = 0.9): Variants => ({
  off: { pathLength: 1, opacity: 0.55 },
  on: { pathLength: [0, 1], opacity: 1, transition: { pathLength: { duration, delay, ease: EASE }, opacity: { duration: 0.2, delay } } },
});
const pop = (delay = 0): Variants => ({
  off: { opacity: 0.6, y: 0 },
  on: { opacity: [0, 1], y: [8, 0], transition: { duration: 0.6, delay, ease: EASE } },
});

type ArtProps = { on: boolean };

function Frame({ on, label, children }: ArtProps & { label: string; children: ReactNode }) {
  return (
    <motion.svg viewBox="0 0 400 250" role="img" aria-label={label} className="h-full w-full" initial={false} animate={on ? "on" : "off"}>
      {children}
    </motion.svg>
  );
}

/* 01 — Model the data first: three collections and how they relate */
function Table({ x, y, w, name, fields, delay }: { x: number; y: number; w: number; name: string; fields: string[]; delay: number }) {
  const h = 30 + fields.length * 17;
  return (
    <motion.g variants={pop(delay)}>
      <rect x={x} y={y} width={w} height={h} rx={9} fill="#151515" stroke={LINE} />
      <path d={`M${x} ${y + 24}h${w}`} stroke={LINE} />
      <text x={x + 12} y={y + 16} fontSize={11} fill={BONE} style={mono}>
        {name}
      </text>
      {fields.map((f, i) => (
        <text key={f} x={x + 12} y={y + 40 + i * 17} fontSize={10} fill={i === 0 ? ACCENT : MUTED} style={mono}>
          {f}
        </text>
      ))}
    </motion.g>
  );
}

function SchemaArt({ on }: ArtProps) {
  return (
    <Frame on={on} label="Three database collections — users, bookings and wallets — linked by user id">
      <motion.path d="M128 60 C 200 60, 206 77, 274 77" fill="none" stroke={ACCENT} strokeWidth={1.5} variants={draw(0.45)} />
      <motion.path d="M75 124 C 75 168, 106 178, 150 178" fill="none" stroke={ACCENT} strokeWidth={1.5} variants={draw(0.6)} />
      <Table x={22} y={26} w={106} name="users" fields={["_id", "name", "email", "role"]} delay={0} />
      <Table x={274} y={26} w={104} name="wallets" fields={["_id", "userId", "balance"]} delay={0.15} />
      <Table x={150} y={128} w={128} name="bookings" fields={["_id", "userId", "caregiverId", "status"]} delay={0.28} />
      {[
        [128, 60],
        [274, 77],
        [75, 124],
        [150, 178],
      ].map(([cx, cy]) => (
        <motion.circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={3} fill={ACCENT} variants={pop(0.9)} />
      ))}
    </Frame>
  );
}

/* 02 — Ship in thin slices: small branches merged back one at a time */
const SLICES = ["auth", "cart", "checkout", "refunds"];

function SlicesArt({ on }: ArtProps) {
  return (
    <Frame on={on} label="A git history: four small branches — auth, cart, checkout, refunds — each merged and released">
      <motion.path d="M24 160 H 376" stroke="#3d3c38" strokeWidth={2} strokeLinecap="round" variants={draw(0, 0.8)} />
      {SLICES.map((name, i) => {
        const x = 40 + i * 86;
        const end = x + 68;
        const delay = 0.35 + i * 0.28;
        return (
          <g key={name}>
            <motion.path
              d={`M${x} 160 C ${x + 16} 160 ${x + 14} 108 ${x + 30} 108 L ${end - 30} 108 C ${end - 14} 108 ${end - 16} 160 ${end} 160`}
              fill="none"
              stroke={i === SLICES.length - 1 ? ACCENT : "#6f6c67"}
              strokeWidth={1.6}
              variants={draw(delay, 0.7)}
            />
            <motion.text x={x + 34} y={96} textAnchor="middle" fontSize={10} fill={BONE} style={mono} variants={pop(delay + 0.2)}>
              {name}
            </motion.text>
            <motion.circle cx={x} cy={160} r={4} fill="#0e0e0e" stroke="#8e8b86" strokeWidth={1.5} variants={pop(delay)} />
            <motion.circle cx={end} cy={160} r={5} fill={ACCENT} variants={pop(delay + 0.55)} />
            <motion.text x={end} y={186} textAnchor="middle" fontSize={9} fill={MUTED} style={mono} variants={pop(delay + 0.6)}>
              {`v0.${i + 1}`}
            </motion.text>
          </g>
        );
      })}
      <motion.text x={24} y={226} fontSize={9} fill="#5d5b57" style={mono} variants={pop(1.6)}>
        main
      </motion.text>
    </Frame>
  );
}

/* 03 — Performance is a feature: a speed gauge and the three Core Web Vitals */
const VITALS = ["LCP", "CLS", "INP"];

function GaugeArt({ on }: ArtProps) {
  const arc = "M112 170 A 88 88 0 0 1 288 170";
  return (
    <Frame on={on} label="A speed gauge pushed toward fast, above the three Core Web Vitals: LCP, CLS and INP">
      {Array.from({ length: 13 }, (_, i) => {
        const a = Math.PI + (i / 12) * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        // rounded, so the server's and the browser's last-digit trig differences can't break hydration
        const r = (v: number) => Math.round(v * 100) / 100;
        const outer = i % 3 ? 106 : 110;
        return <line key={i} x1={r(200 + c * 102)} y1={r(170 + s * 102)} x2={r(200 + c * outer)} y2={r(170 + s * outer)} stroke="#3d3c38" strokeWidth={1.5} />;
      })}
      <path d={arc} fill="none" stroke="#232321" strokeWidth={12} strokeLinecap="round" />
      <motion.path
        d={arc}
        fill="none"
        stroke={ACCENT}
        strokeWidth={12}
        strokeLinecap="round"
        variants={{
          off: { pathLength: 0.9, opacity: 0.6 },
          on: { pathLength: [0, 0.9], opacity: 1, transition: { duration: 1.3, delay: 0.2, ease: EASE } },
        }}
      />
      <motion.line
        x1={200}
        y1={170}
        x2={200}
        y2={98}
        stroke={BONE}
        strokeWidth={2.5}
        strokeLinecap="round"
        style={{ originX: 0.5, originY: 1 }}
        variants={{
          off: { rotate: 72 },
          on: { rotate: [-90, 72], transition: { duration: 1.3, delay: 0.2, ease: EASE } },
        }}
      />
      <circle cx={200} cy={170} r={7} fill={ACCENT} />
      {VITALS.map((v, i) => (
        <motion.g key={v} variants={pop(0.9 + i * 0.12)}>
          <rect x={110 + i * 64} y={200} width={52} height={22} rx={11} fill="#151515" stroke={LINE} />
          <circle cx={124 + i * 64} cy={211} r={3} fill="#4ade80" />
          <text x={132 + i * 64} y={215} fontSize={10} fill={BONE} style={mono}>
            {v}
          </text>
        </motion.g>
      ))}
    </Frame>
  );
}

/* 04 — Motion with intent: this site's own easing curve, against a linear one */
const CURVE_MS = 1.6;
const REST = 1;

function EasingArt({ on }: ArtProps) {
  const loop = (ease: "linear" | typeof EASE) => ({ duration: CURVE_MS, ease, repeat: Infinity, repeatDelay: REST });
  return (
    <Frame on={on} label="The easing curve cubic-bezier(0.16, 1, 0.3, 1): fast out of the gate, gentle into place, shown beside a linear move">
      {[30, 74, 118, 162].map((y) => (
        <line key={y} x1={36} y1={y} x2={236} y2={y} stroke="#1f1f1d" strokeDasharray="2 4" />
      ))}
      <path d="M36 28 V 206 H 238" fill="none" stroke="#3d3c38" />
      <line x1={36} y1={206} x2={68} y2={30} stroke="#4a4844" strokeDasharray="3 3" />
      <line x1={236} y1={30} x2={96} y2={30} stroke="#4a4844" strokeDasharray="3 3" />
      <circle cx={68} cy={30} r={4} fill="#0e0e0e" stroke={MUTED} />
      <circle cx={96} cy={30} r={4} fill="#0e0e0e" stroke={MUTED} />
      <motion.path d="M36 206 C 68 30, 96 30, 236 30" fill="none" stroke={ACCENT} strokeWidth={2} variants={draw(0.1, 1)} />
      <motion.circle
        r={5.5}
        fill={BONE}
        initial={false}
        animate={on ? { cx: [36, 236], cy: [206, 30] } : { cx: 236, cy: 30 }}
        transition={on ? { cx: loop("linear"), cy: loop(EASE) } : { duration: 0 }}
      />
      <text x={36} y={232} fontSize={9.5} fill={MUTED} style={mono}>
        cubic-bezier(0.16, 1, 0.3, 1)
      </text>

      {[
        { x: 300, label: "eased", ease: EASE, color: ACCENT },
        { x: 352, label: "linear", ease: "linear" as const, color: "#6f6c67" },
      ].map((t) => (
        <g key={t.label}>
          <line x1={t.x} y1={30} x2={t.x} y2={206} stroke="#232321" strokeWidth={14} strokeLinecap="round" />
          <motion.circle
            cx={t.x}
            r={7}
            fill={t.color}
            initial={false}
            animate={on ? { cy: [206, 30] } : { cy: 30 }}
            transition={on ? loop(t.ease) : { duration: 0 }}
          />
          <text x={t.x} y={232} textAnchor="middle" fontSize={9.5} fill={MUTED} style={mono}>
            {t.label}
          </text>
        </g>
      ))}
    </Frame>
  );
}

/** Drawings in the same order as the principles in src/data/redesign.ts. */
export const approachArt = [SchemaArt, SlicesArt, GaugeArt, EasingArt];
