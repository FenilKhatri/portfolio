import * as THREE from "three";
import { showcase } from "@/data/redesign";

/*
 * What the Selected work laptop shows: a browser window with the project's live
 * address and its real screenshot, one texture per project. Screenshots come
 * through Next's image route, so they are same-origin and safe to draw into WebGL.
 */

const W = 1600;
const H = 1000;
const BAR = 64;

const host = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** The colour at the image's top-left corner, used to fill around it so the fit looks seamless. */
function edgeColour(img: HTMLImageElement): string {
  const probe = document.createElement("canvas");
  probe.width = probe.height = 4;
  const p = probe.getContext("2d", { willReadFrequently: true });
  if (!p) return "#0d0e12";
  p.drawImage(img, 0, 0, 4, 4);
  const [r, g, b] = p.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
}

function paint(ctx: CanvasRenderingContext2D, family: string, name: string, address: string, img?: HTMLImageElement) {
  // page area: the screenshot, fitted whole, on its own edge colour
  ctx.fillStyle = img ? edgeColour(img) : "#0d0e12";
  ctx.fillRect(0, BAR, W, H - BAR);
  if (img) {
    const s = Math.min(W / img.naturalWidth, (H - BAR) / img.naturalHeight);
    const dw = img.naturalWidth * s;
    const dh = img.naturalHeight * s;
    ctx.drawImage(img, (W - dw) / 2, BAR + (H - BAR - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = "#6f6c67";
    ctx.font = `500 40px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(name, W / 2, BAR + (H - BAR) / 2);
  }

  // browser bar with the live address
  ctx.fillStyle = "#16171c";
  ctx.fillRect(0, 0, W, BAR);
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.fillRect(0, BAR - 1, W, 1);
  ctx.fillStyle = "#35363c";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(32 + i * 24, BAR / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#0e0f13";
  roundRect(ctx, W / 2 - 330, 14, 660, BAR - 28, 18);
  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.arc(W / 2 - 300, BAR / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#a9a6a0";
  ctx.font = `500 21px ${family}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(address, W / 2, BAR / 2 + 1);
}

export type ProjectScreens = {
  material: THREE.MeshBasicMaterial;
  textures: THREE.CanvasTexture[];
  dispose: () => void;
};

export function createProjectScreens(): ProjectScreens {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim() || "monospace";
  const textures = showcase.map((p) => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const address = host(p.live);
      paint(ctx, family, p.name, address);
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        paint(ctx, family, p.name, address, img);
        texture.needsUpdate = true;
      };
      img.src = `/_next/image?url=${encodeURIComponent(p.image)}&w=1920&q=75`;
    }
    return texture;
  });
  const material = new THREE.MeshBasicMaterial({ map: textures[0], toneMapped: false });
  return {
    material,
    textures,
    dispose: () => {
      for (const t of textures) t.dispose();
      material.dispose();
    },
  };
}
