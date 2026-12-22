import { BufferAttribute, BufferGeometry, DataTexture, GLSL3, LinearFilter, LinearMipmapLinearFilter, Mesh, RawShaderMaterial, RedFormat, UnsignedByteType } from "three";
import type { IUniform, WebGLRenderer } from "three";
import { lightGLSL } from "./shading.ts";

/** Point on a rounded square (superellipse) of half size 1 at angle a. */
function squircle(a: number, n: number): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const r = Math.pow(Math.pow(Math.abs(c), n) + Math.pow(Math.abs(s), n), -1 / n);
  return [c * r, s * r];
}

/** Height of the cap for a half size of 1. */
const CAP_HEIGHT = 0.74;

type Ring = [half: number, y: number, power: number];

/**
 * The key: a tapered, dished cap lofted from rounded squares. Centred on the origin, half size 1.
 * It is hollow with a stem underneath, like the real thing, because a somersault shows it off.
 */
function keycapGeometry(around = 112): BufferGeometry {
  const H = CAP_HEIGHT;
  // the hollow, from the middle of its ceiling out and down to the foot
  const shell: Ring[] = [
    [0, 0.45, 4],
    [0.4, 0.45, 4],
    [0.68, 0.445, 4],
    [0.765, 0.4, 4.2],
    [0.8, 0.3, 4.4],
    [0.84, 0.1, 4.7],
    [0.87, 0.02, 4.9],
  ];
  // rolled foot, so the key looks finished when it is lifted out of its socket
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    shell.push([0.93 + 0.07 * Math.sin(a), 0.07 * (1 - Math.cos(a)), 4.9]);
  }
  // tapered wall
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    shell.push([1 - 0.125 * t, 0.07 + (H - 0.27) * t, 4.9 - 0.4 * t]);
  }
  // wide rolled shoulder
  for (let i = 1; i <= 10; i++) {
    const a = (i / 10) * (Math.PI / 2);
    shell.push([0.875 - 0.2 * (1 - Math.cos(a)), H - 0.2 + 0.2 * Math.sin(a), 4.5 - 0.6 * (i / 10)]);
  }
  // dished top, a finger's hollow
  const rim = 0.675;
  for (let i = 1; i <= 14; i++) {
    const r = rim * (1 - i / 14);
    const t = r / rim;
    const bowl = 1 - t * t;
    shell.push([r, H - 0.075 * bowl * bowl, 3.9 - 1.7 * (1 - t)]);
  }
  const stem: Ring[] = [
    [0, 0.05, 2],
    [0.21, 0.05, 2],
    [0.25, 0.08, 2],
    [0.25, 0.46, 2],
  ];

  const pos: number[] = [];
  const uv: number[] = [];
  const under: number[] = [];
  const idx: number[] = [];
  const loft = (rings: Ring[], isUnder: (ring: number) => boolean) => {
    const first = pos.length / 3;
    rings.forEach(([half, y, power], r) => {
      for (let k = 0; k < around; k++) {
        const [x, z] = squircle((k / around) * Math.PI * 2, power);
        pos.push(x * half, y - H / 2, z * half);
        uv.push(x * half * 0.5 + 0.5, z * half * 0.5 + 0.5);
        under.push(isUnder(r) ? 1 : 0);
      }
    });
    for (let r = 0; r < rings.length - 1; r++) {
      for (let k = 0; k < around; k++) {
        const a = first + r * around + k;
        const b = first + r * around + ((k + 1) % around);
        idx.push(a, a + around, b, b, a + around, b + around);
      }
    }
  };
  loft(shell, (r) => r < 7);
  loft(stem, () => true);

  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute("aUnder", new BufferAttribute(new Float32Array(under), 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

const vertex = /* glsl */ `
  precision highp float;
  in vec3 position;
  in vec3 normal;
  in vec2 uv;
  in float aUnder;
  uniform mat4 projectionMatrix;
  uniform mat4 viewMatrix;
  uniform mat4 modelMatrix;
  out vec3 vWorld;
  out vec3 vNormal;
  out vec3 vLocal;
  out vec2 vUv;
  out float vUnder;
  void main() {
    vUnder = aUnder;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    mat3 m = mat3(modelMatrix);
    // inverse transpose, written out so squash and stretch keep honest highlights
    vNormal = mat3(cross(m[1], m[2]), cross(m[2], m[0]), cross(m[0], m[1])) * normal;
    vLocal = position + vec3(0.0, 0.37, 0.0);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  in vec3 vWorld;
  in vec3 vNormal;
  in vec3 vLocal;
  in vec2 vUv;
  in float vUnder;
  uniform vec3 cameraPosition;
  uniform sampler2D uLabel;
  uniform vec3 uCap;
  uniform vec3 uCapDeep;
  uniform vec3 uInk;
  uniform float uKeyLight;
  uniform float uKeyFloor;
  out vec4 outColor;
  ${lightGLSL}
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float day = dayAt(vWorld.xz);
    float ink = texture(uLabel, vUv).r * smoothstep(0.54, 0.62, vLocal.y);
    // light soaks through the thin shoulder and pools at the skirt
    float body = smoothstep(-0.05, 0.72, vLocal.y);
    // daylight would bleach apricot to yellow, so it starts out redder there
    vec3 cap = mix(uCapDeep, uCap, body) * mix(vec3(1.0), mix(vec3(1.0, 0.92, 0.34), vec3(1.0, 0.50, 0.62), body), day);
    // inside, the lamp lights the ceiling; the stem has the usual cross to fit a switch
    cap = mix(cap, uCap * mix(0.85, 0.55, day) * (0.45 + 1.3 * vLocal.y), vUnder);
    vec2 arm = abs(vLocal.xz);
    float cross = step(vLocal.y, 0.062) * step(max(arm.x, arm.y), 0.155) * step(min(arm.x, arm.y), 0.038);
    ink = max(ink, cross * vUnder);
    vec3 albedo = mix(cap, uInk, ink * 0.94);

    float sun = max((dot(N, uSunDir) + 0.35) / 1.35, 0.0);
    vec3 ambient = mix(mix(uFloor[0], uFloor[1], day), mix(uHorizon[0], uHorizon[1], day), 0.5 + 0.5 * N.y) * 1.6
                 + mix(uZenith[0], uZenith[1], day) * max(N.y, 0.0);
    float seat = mix(0.25, 1.0, smoothstep(-0.4, 3.2, vWorld.y - uKeyFloor));
    ambient = mix(ambient, vec3(dot(ambient, vec3(0.33))), 0.55);   // keep the cap's own colour under a blue sky
    vec3 col = albedo * (ambient * 0.8 * seat + mix(uSunCol[0], uSunCol[1], day) * sun * seat * 0.8);
    // the lamp inside
    float thin = pow(1.0 - max(dot(N, V), 0.0), 2.0);
    col += cap * (1.0 - ink) * uKeyLight * mix(0.78, 0.05, day) * (0.75 + 0.7 * thin) * mix(0.75, 1.0, body);
    // clear coat
    vec3 R = reflect(-V, N);
    float fres = 0.045 + 0.955 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    col += studio(R, day) * (fres * 1.1 + 0.05) * seat;
    vec3 screen = film(col, day);
    float grey = dot(screen, vec3(0.3, 0.55, 0.15));
    screen = clamp(mix(vec3(grey), screen, 1.22), 0.0, 1.0);   // film softens strong colour; give some back
    screen = mix(screen, uInk * 1.2, ink * 0.8);               // lettering stays legible in any light
    outColor = vec4(toScreen(screen), 1.0);
  }
`;

export type Keycap = {
  mesh: Mesh<BufferGeometry, RawShaderMaterial>;
  setLabel: (text: string) => void;
  /** Gets a label ready before it is needed. */
  prepare: (text: string, renderer: WebGLRenderer) => void;
  dispose: () => void;
};

/** Labels are drawn on a square of this many pixels; the lettering takes up the middle half. */
const LABEL_SIZE = 512;

/** `font` is the CSS family the page uses for its display type, so key and headline match. */
export function createKeycap(shared: Record<string, IUniform>, font: string): Keycap {
  const size = LABEL_SIZE;
  let pen: CanvasRenderingContext2D | null = null;
  // the key changes its label in mid-air, where drawing and uploading one would be felt
  const labels = new Map<string, DataTexture>();

  const draw = (text: string) => {
    if (!pen) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      pen = canvas.getContext("2d", { willReadFrequently: true })!;
    }
    const ctx = pen;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const lines = text.split("\n");
    const room = size * 0.5;
    const set = (px: number) => {
      ctx.font = `640 ${px}px ${font}`;
      (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${-0.035 * px}px`;
    };
    let px = size * 0.24;
    set(px);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    px = Math.min(px, (px * room) / widest);
    set(px);
    const lead = px * 0.98;
    const top = size / 2 - ((lines.length - 1) * lead) / 2 + px * 0.34;
    lines.forEach((l, i) => ctx.fillText(l, size / 2, top + i * lead));
    // one channel is all the shader reads
    const rgba = ctx.getImageData(0, 0, size, size).data;
    const ink = new Uint8Array(size * size);
    for (let i = 0; i < ink.length; i++) ink[i] = rgba[i * 4];
    const tex = new DataTexture(ink, size, size, RedFormat, UnsignedByteType);
    tex.generateMipmaps = true;
    tex.minFilter = LinearMipmapLinearFilter;
    tex.magFilter = LinearFilter;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
  };
  const label = (text: string) => {
    let tex = labels.get(text);
    if (!tex) labels.set(text, (tex = draw(text)));
    return tex;
  };

  const material = new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: { ...shared, uLabel: { value: null } },
  });
  const geometry = keycapGeometry();
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return {
    mesh,
    setLabel(text) {
      material.uniforms.uLabel.value = label(text);
    },
    prepare(text, renderer) {
      if (!labels.has(text)) renderer.initTexture(label(text));
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      for (const tex of labels.values()) tex.dispose();
    },
  };
}
