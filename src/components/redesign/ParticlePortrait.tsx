"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import * as THREE from "three";

/**
 * Hero signature: the profile photo (background kept) rebuilt from
 * thousands of 3D particles. They fly in and assemble on load, lean
 * toward the cursor, push away from it, and scatter as the hero
 * scrolls out of view. With a mouse, hovering resolves the photo; on a
 * touch screen, a tap does (and a second tap scatters it again).
 */

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uScatter;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uSize;
  uniform float uPixelRatio;
  attribute vec3 aStart;
  attribute vec3 aColor;
  attribute float aSeed;
  attribute vec2 aUv;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // staggered assembly: each particle has its own start delay
    float t = clamp((uProgress - aSeed * 0.45) / 0.55, 0.0, 1.0);
    t = 1.0 - pow(1.0 - t, 3.0);
    vec3 p = mix(aStart, position, t);

    // hover: particles flatten and lock into the real photo
    p.z *= 1.0 - uHover;
    // gentle breathing + a soft wave around the cursor when not hovered
    p.z += sin(uTime * 0.9 + aSeed * 40.0) * 0.012 * t * (1.0 - uHover);
    float dist = length(p.xy - uMouse);
    p.z += sin(dist * 22.0 - uTime * 4.0) * smoothstep(0.35, 0.0, dist) * 0.025 * t * (1.0 - uHover);

    // scroll-out scatter
    vec3 dir = normalize(aStart - position + vec3(0.0001));
    p += dir * uScatter * (0.6 + aSeed * 2.2);

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * mix(1.0, 1.75, uHover) * uPixelRatio * (1.0 / -mv.z);

    vColor = aColor;
    // soft vignette so the photo melts into the page
    vec2 c = aUv - 0.5;
    float edge = 1.0 - smoothstep(0.31, 0.5, length(c));
    vAlpha = edge * (0.25 + 0.75 * t) * (1.0 - uScatter * 0.85) * (1.0 - uHover * 0.15);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float r = length(c);
    if (r > 0.5) discard;
    float a = smoothstep(0.5, 0.38, r) * vAlpha;
    gl_FragColor = vec4(pow(vColor, vec3(0.85)) * 1.12, a);
  }
`;

export default function ParticlePortrait({ src, onResolve }: { src: string; onResolve?: (resolved: boolean) => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const onResolveRef = useRef(onResolve);
  useEffect(() => {
    onResolveRef.current = onResolve;
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: "high-performance" });
    } catch {
      queueMicrotask(() => setFallback(true));
      return;
    }

    const isMobile = mount.clientWidth < 640;
    const GRID = isMobile ? 130 : 190;
    const pr = Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, mount.clientWidth / mount.clientHeight, 0.1, 100);
    camera.position.set(0, 0, 3.2);

    // dot size follows the on-screen spacing so the photo reads as one image
    const fitSize = () => {
      const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      const spacing = mount.clientHeight / (GRID * halfH);
      uniforms.uSize.value = spacing * 1.05 * camera.position.z;
    };

    const group = new THREE.Group();
    scene.add(group);

    const uniforms = {
      uTime: { value: 0 },
      uProgress: { value: reduce ? 1 : 0 },
      uScatter: { value: 0 },
      uMouse: { value: new THREE.Vector2(10, 10) },
      uHover: { value: 0 },
      uSize: { value: 1 },
      uPixelRatio: { value: pr },
    };
    fitSize();

    let raf = 0;
    let disposed = false;
    const geometry = new THREE.BufferGeometry();
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });

    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.src = src;
    img.onload = () => {
      if (disposed) return;
      const cvs = document.createElement("canvas");
      cvs.width = GRID;
      cvs.height = GRID;
      const ctx = cvs.getContext("2d", { willReadFrequently: true });
      if (!ctx) return setFallback(true);
      ctx.drawImage(img, 0, 0, GRID, GRID);
      const data = ctx.getImageData(0, 0, GRID, GRID).data;

      const count = GRID * GRID;
      const pos = new Float32Array(count * 3);
      const start = new Float32Array(count * 3);
      const col = new Float32Array(count * 3);
      const seed = new Float32Array(count);
      const uv = new Float32Array(count * 2);
      const size = 2.0; // world units across

      for (let y = 0; y < GRID; y++) {
        for (let x = 0; x < GRID; x++) {
          const i = y * GRID + x;
          const k = i * 4;
          const r = data[k] / 255, g = data[k + 1] / 255, b = data[k + 2] / 255;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          pos[i * 3] = (x / GRID - 0.5) * size;
          pos[i * 3 + 1] = -(y / GRID - 0.5) * size;
          pos[i * 3 + 2] = (lum - 0.5) * 0.18; // light relief = real depth
          // start: a wide shell around the camera
          const th = Math.random() * Math.PI * 2;
          const ph = Math.acos(2 * Math.random() - 1);
          const rad = 2.5 + Math.random() * 3;
          start[i * 3] = rad * Math.sin(ph) * Math.cos(th);
          start[i * 3 + 1] = rad * Math.sin(ph) * Math.sin(th);
          start[i * 3 + 2] = rad * Math.cos(ph) - 1.5;
          col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b;
          seed[i] = Math.random();
          uv[i * 2] = x / GRID; uv[i * 2 + 1] = y / GRID;
        }
      }
      geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geometry.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
      geometry.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
      geometry.setAttribute("aUv", new THREE.BufferAttribute(uv, 2));
      group.add(new THREE.Points(geometry, material));
      startTime = performance.now();
      if (reduce) renderer.render(scene, camera);
    };
    img.onerror = () => setFallback(true);

    // pointer -> world coords on the image plane
    const target = new THREE.Vector2(10, 10);
    const tilt = new THREE.Vector2(0, 0);
    const pointAt = (clientX: number, clientY: number, lean = 1) => {
      const rect = mount.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
      const halfH = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      target.set(nx * halfH * camera.aspect, ny * halfH);
      tilt.set(nx * lean, ny * lean);
    };
    let hoverTarget = 0;
    let tapped = false; // resolved by a tap on a touch screen
    const release = () => { target.set(10, 10); tilt.set(0, 0); hoverTarget = 0; };

    // mouse and pen: hover resolves the photo
    const onMove = (e: PointerEvent) => { if (e.pointerType !== "touch") pointAt(e.clientX, e.clientY); };
    const onEnter = (e: PointerEvent) => { if (e.pointerType !== "touch") hoverTarget = 1; };
    const onLeave = (e: PointerEvent) => { if (e.pointerType !== "touch") release(); };

    // touch: a tap (not a scroll) toggles it, with a ripple where the finger landed
    let down: { x: number; y: number; t: number } | null = null;
    const onDown = (e: PointerEvent) => { if (e.pointerType === "touch") down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const onCancel = () => { down = null; };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || !down) return;
      const isTap = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12 && performance.now() - down.t < 600;
      down = null;
      if (!isTap) return;
      tapped = !tapped;
      if (tapped) {
        pointAt(e.clientX, e.clientY, 0.6);
        hoverTarget = 1;
      } else release();
      onResolveRef.current?.(tapped);
      const rect = mount.getBoundingClientRect();
      setRipple({ x: e.clientX - rect.left, y: e.clientY - rect.top, id: performance.now() });
    };
    if (!reduce) {
      mount.addEventListener("pointermove", onMove);
      mount.addEventListener("pointerleave", onLeave);
      mount.addEventListener("pointerenter", onEnter);
      mount.addEventListener("pointerdown", onDown);
      mount.addEventListener("pointerup", onUp);
      mount.addEventListener("pointercancel", onCancel);
    }

    const onScroll = () => {
      const rect = mount.getBoundingClientRect();
      const out = Math.min(Math.max(-rect.top / (rect.height * 0.9), 0), 1);
      uniforms.uScatter.value = reduce ? 0 : out;
      // scrolling away lets a tapped photo fall back into particles
      if (tapped && out > 0.3) {
        tapped = false;
        release();
        onResolveRef.current?.(false);
      }
      if (reduce) renderer.render(scene, camera);
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    const onResize = () => {
      const w = mount.clientWidth, h = mount.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fitSize();
      if (reduce) renderer.render(scene, camera);
    };
    window.addEventListener("resize", onResize);

    // stop drawing while the hero is off-screen, so the rest of the page scrolls smoothly
    let visible = true;
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf && !reduce) loop();
    }, { rootMargin: "120px" });
    io.observe(mount);

    let startTime = performance.now();
    const loop = () => {
      if (!visible) { raf = 0; return; }
      raf = requestAnimationFrame(loop);
      const t = (performance.now() - startTime) / 1000;
      uniforms.uTime.value = t;
      uniforms.uProgress.value = Math.min(t / 2.6, 1);
      uniforms.uMouse.value.lerp(target, 0.12);
      const h = uniforms.uHover.value + (hoverTarget - uniforms.uHover.value) * 0.07;
      uniforms.uHover.value = h;
      // the sharp photo fades in only once the particles have locked together
      if (photoRef.current) photoRef.current.style.opacity = String(Math.max(0, (h - 0.35) / 0.65) * Math.min(t / 2.6, 1));
      group.rotation.y += (tilt.x * 0.18 - group.rotation.y) * 0.06;
      group.rotation.x += (-tilt.y * 0.12 - group.rotation.x) * 0.06;
      renderer.render(scene, camera);
    };
    if (!reduce) loop();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      mount.removeEventListener("pointermove", onMove);
      mount.removeEventListener("pointerleave", onLeave);
      mount.removeEventListener("pointerenter", onEnter);
      mount.removeEventListener("pointerdown", onDown);
      mount.removeEventListener("pointerup", onUp);
      mount.removeEventListener("pointercancel", onCancel);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [src]);

  return (
    <div ref={mountRef} className="relative h-full w-full touch-pan-y" aria-label="Photo of Fenil Khatri" role="img">
      {!fallback && (
        <div ref={photoRef} className="pointer-events-none absolute inset-0 z-10 opacity-0" aria-hidden="true">
          <div className="absolute top-1/2 left-1/2 aspect-square h-full -translate-x-1/2 -translate-y-1/2 [mask-image:radial-gradient(closest-side,black_62%,transparent_100%)]">
            <Image src={src} alt="" fill sizes="(max-width: 768px) 100vw, 60vw" className="object-cover" />
          </div>
        </div>
      )}
      <AnimatePresence>
        {ripple && (
          <motion.span
            key={ripple.id}
            aria-hidden="true"
            initial={{ scale: 0.15, opacity: 0.95 }}
            animate={{ scale: 1.2, opacity: 0 }}
            transition={{ scale: { duration: 1.1, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: 1, ease: "linear" } }}
            onAnimationComplete={() => setRipple(null)}
            className="pointer-events-none absolute z-20 -mt-24 -ml-24 h-48 w-48 rounded-full border-[1.5px] border-white/80 shadow-[0_0_24px_rgba(255,255,255,0.25)]"
            style={{ left: ripple.x, top: ripple.y }}
          />
        )}
      </AnimatePresence>
      {fallback && (
        <Image src={src} alt="Fenil Khatri" fill priority className="object-cover [mask-image:radial-gradient(ellipse_at_center,black_55%,transparent_80%)]" sizes="(max-width: 768px) 100vw, 50vw" />
      )}
    </div>
  );
}
