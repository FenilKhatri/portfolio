import * as THREE from "three";
import { screenCode, tokenColors } from "@/data/hero";

/*
 * The laptop screen: an editor with the whole file drawn into one texture,
 * once. A small shader hides what hasn't been "typed" yet, so typing costs
 * a couple of uniforms per frame instead of re-uploading the texture.
 */

const W = 1024;
const H = 640;
const BAR = 44; // title bar
const STATUS = 30; // status bar
const TOP = BAR + 20; // top of the first code line
const LINE_H = 33;
const GUTTER = 16; // line numbers start here
const LEFT = 80; // code starts here
const FONT_PX = 24;
/** JetBrains Mono advances exactly 0.6em; every character is placed on this grid so the reveal lines up. */
const CHAR_W = FONT_PX * 0.6;

export const lineLengths = screenCode.map((line) => line.reduce((n, [text]) => n + text.length, 0));

function paint(ctx: CanvasRenderingContext2D, family: string) {
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#111217");
  bg.addColorStop(1, "#0b0c0f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // title bar with two tabs
  ctx.fillStyle = "#16171c";
  ctx.fillRect(0, 0, W, BAR);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, BAR - 1, W, 1);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(24 + i * 19, BAR / 2, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = "#35363c";
    ctx.fill();
  }
  ctx.fillStyle = "#111217";
  ctx.fillRect(92, 7, 136, BAR - 7);
  ctx.fillStyle = "#ff4a1c";
  ctx.fillRect(92, 7, 136, 2);
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.font = `500 15px ${family}`;
  ctx.fillStyle = "#e7e3dc";
  ctx.fillText("fenil.ts", 112, BAR / 2 + 3);
  ctx.fillStyle = "#5b5955";
  ctx.fillText("build.ts", 248, BAR / 2 + 3);

  // code with line numbers
  ctx.font = `500 ${FONT_PX}px ${family}`;
  screenCode.forEach((line, i) => {
    const y = TOP + i * LINE_H + LINE_H / 2;
    ctx.textAlign = "right";
    ctx.fillStyle = "#45443f";
    ctx.fillText(String(i + 1), LEFT - 20, y);
    ctx.textAlign = "left";
    let col = 0;
    for (const [text, kind] of line) {
      ctx.fillStyle = tokenColors[kind];
      for (const ch of text) {
        if (ch !== " ") ctx.fillText(ch, LEFT + col * CHAR_W, y);
        col += 1;
      }
    }
  });

  // status bar
  ctx.fillStyle = "#121318";
  ctx.fillRect(0, H - STATUS, W, STATUS);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, H - STATUS, W, 1);
  ctx.font = `500 13px ${family}`;
  ctx.fillStyle = "#8e8b86";
  ctx.beginPath();
  ctx.arc(22, H - STATUS / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillText("main", 34, H - STATUS / 2 + 1);
  ctx.textAlign = "right";
  ctx.fillText("TypeScript   UTF-8", W - 18, H - STATUS / 2 + 1);
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D map;
  uniform float uLine;
  uniform float uCol;
  uniform float uPower;
  uniform float uBlink;
  uniform float uTime;
  uniform vec3 uCursor;
  varying vec2 vUv;

  void main() {
    vec2 px = vec2(vUv.x * ${W.toFixed(1)}, (1.0 - vUv.y) * ${H.toFixed(1)});
    vec4 col = texture2D(map, vUv);
    float li = floor((px.y - ${TOP.toFixed(1)}) / ${LINE_H.toFixed(1)});
    if (px.y >= ${TOP.toFixed(1)} && li < ${screenCode.length.toFixed(1)} && px.x >= ${GUTTER.toFixed(1)}) {
      float edge = ${LEFT.toFixed(1)} + uCol * ${CHAR_W.toFixed(2)};
      bool hidden = li > uLine + 0.5 || (abs(li - uLine) < 0.5 && px.x >= ${LEFT.toFixed(1)} && px.x > edge);
      // an untyped spot shows the empty editor: the same row, far right, where no line reaches
      if (hidden) col = texture2D(map, vec2(0.985, vUv.y));
      float rowTop = ${TOP.toFixed(1)} + li * ${LINE_H.toFixed(1)};
      bool onCaretRow = abs(li - uLine) < 0.5 && px.y > rowTop + 5.0 && px.y < rowTop + ${(LINE_H - 5).toFixed(1)};
      bool lit = uBlink < 0.5 || fract(uTime * 0.9) < 0.55;
      if (onCaretRow && lit && px.x >= edge && px.x < edge + 2.5) col.rgb = uCursor;
    }
    // a soft falloff toward the corners, like a real panel
    float vignette = 1.0 - 0.22 * smoothstep(0.35, 0.75, length(vUv - 0.5));
    gl_FragColor = vec4(col.rgb * uPower * vignette, 1.0);
    #include <colorspace_fragment>
  }
`;

export type CodeScreen = THREE.ShaderMaterial & {
  uniforms: {
    map: { value: THREE.CanvasTexture };
    uLine: { value: number };
    uCol: { value: number };
    uPower: { value: number };
    uBlink: { value: number };
    uTime: { value: number };
    uCursor: { value: THREE.Color };
  };
};

/**
 * The screen material, with the editor painted in. Paints straight away with
 * whatever mono font is available, and again once JetBrains Mono has loaded.
 */
export function createCodeScreen(): CodeScreen {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains").trim() || "monospace";
    const draw = () => {
      paint(ctx, family);
      texture.needsUpdate = true;
    };
    draw();
    document.fonts.load(`500 ${FONT_PX}px ${family}`).then(draw, () => undefined);
  }
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: texture },
      uLine: { value: 0 },
      uCol: { value: 0 },
      uPower: { value: 0 },
      uBlink: { value: 0 },
      uTime: { value: 0 },
      uCursor: { value: new THREE.Color("#ff4a1c") },
    },
    vertexShader,
    fragmentShader,
    toneMapped: false,
  }) as CodeScreen;
}
