import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  GLSL3,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NearestFilter,
  RawShaderMaterial,
  RGBAFormat,
  Vector4,
} from "three";
import type { IUniform, Matrix4 } from "three";
import type { Grid } from "./grid.ts";
import { cellX, cellZ } from "./grid.ts";
import { lightGLSL } from "./shading.ts";

/** Where the light lives, below the lowest pin. */
const FLOOR = -4;

/** One pin: a rounded square column with a soft bevel. Its top sits at y = 0; the bottom ring is flagged so the shader can stretch it to the floor. */
function pinGeometry(cornerSteps: number, bevelSteps: number) {
  const HALF = 0.5;
  const RADIUS = 0.17;
  const BEVEL = 0.085;
  const rings: [inset: number, y: number, up: number, out: number, bottom: number][] = [];
  for (let i = 0; i <= bevelSteps; i++) {
    const a = (i / bevelSteps) * (Math.PI / 2);
    rings.push([BEVEL * (1 - Math.sin(a)), -BEVEL * (1 - Math.cos(a)), Math.cos(a), Math.sin(a), 0]);
  }
  rings.push([0, -1, 0, 1, 1]);
  const pos: number[] = [0, 0, 0];
  const nor: number[] = [0, 1, 0];
  const bottom: number[] = [0];
  const idx: number[] = [];
  const per = 4 * (cornerSteps + 1);
  for (const [inset, y, up, out, low] of rings) {
    for (let c = 0; c < 4; c++) {
      const sx = c === 0 || c === 3 ? 1 : -1;
      const sz = c < 2 ? 1 : -1;
      for (let k = 0; k <= cornerSteps; k++) {
        const a = (c + k / cornerSteps) * (Math.PI / 2);
        const nx = Math.cos(a);
        const nz = Math.sin(a);
        const r = RADIUS - inset * 0.6;
        const flat = HALF - inset - r;
        pos.push(sx * flat + nx * r, y, sz * flat + nz * r);
        nor.push(nx * out, up, nz * out);
        bottom.push(low);
      }
    }
  }
  for (let i = 0; i < per; i++) idx.push(0, 1 + ((i + 1) % per), 1 + i);
  for (let ring = 0; ring < rings.length - 1; ring++) {
    const a = 1 + ring * per;
    const b = a + per;
    for (let i = 0; i < per; i++) {
      const j = (i + 1) % per;
      idx.push(a + i, a + j, b + i, a + j, b + j, b + i);
    }
  }
  return { pos, nor, bottom, idx };
}

const vertex = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec3 position;
  in vec3 normal;
  in float aBottom;
  in vec2 aCell;
  uniform mat4 projectionMatrix;
  uniform mat4 viewMatrix;
  uniform sampler2D uState;
  uniform vec4 uGrid;   // cols, rows, left, far
  uniform float uPitch;
  uniform float uBase;
  uniform float uReady[4];   // how far each picture has faded in since it loaded
  out vec3 vWorld;
  out vec3 vNormal;
  out vec2 vLocal;
  flat out ivec2 vCell;
  flat out vec4 vPin;
  void main() {
    ivec2 cell = ivec2(aCell);
    vec4 pin = texelFetch(uState, cell, 0);
    int slot = int(pin.a);
    float shown = slot > 0 ? fract(pin.a) / 0.999 * uReady[slot - 1] : 0.0;
    // pins showing a picture square off and close ranks, so the picture reads as one sheet
    vec2 square = sign(position.xz) * 0.5;   // every outline point belongs to a corner
    vec2 local = mix(position.xz * 0.915, square, shown);
    vec3 w;
    w.xz = uGrid.zw + (aCell + 0.5 + local) * uPitch;
    w.y = mix(pin.r + position.y * uPitch * mix(1.0, 0.45, shown), uBase, aBottom);
    vWorld = w;
    vNormal = mix(normal, vec3(0.0, 1.0, 0.0), shown * step(0.02, normal.y) * 0.92);
    vLocal = mix(position.xz, square, shown);
    vCell = cell;
    vPin = pin;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec3 vWorld;
  in vec3 vNormal;
  in vec2 vLocal;
  flat in ivec2 vCell;
  flat in vec4 vPin;
  uniform vec3 cameraPosition;
  uniform sampler2D uState;
  uniform sampler2D uTint;
  uniform sampler2D uPicture[4];
  uniform vec4 uFrame[4];  // world rect of each picture: x, z, 1 / width, 1 / depth
  uniform float uReady[4];
  uniform vec4 uGrid;
  uniform float uPitch;
  uniform vec3 uPinCol[2];
  uniform vec3 uGlow[2];
  uniform float uCalm;     // dims the board when something on it matters more
  uniform vec4 uKey;       // centre xyz, half size
  uniform vec3 uKeyCol;
  uniform float uKeyLight;
  uniform float uKeyFloor;
  out vec4 outColor;
  ${lightGLSL}

  float heightAt(ivec2 c) {
    if (c.x < 0 || c.y < 0 || c.x >= int(uGrid.x) || c.y >= int(uGrid.y)) return -50.0;
    return texelFetch(uState, c, 0).r;
  }

  vec3 picture(int slot, vec2 uv, vec2 dx, vec2 dy) {
    if (slot == 1) return textureGrad(uPicture[0], uv, dx, dy).rgb;
    if (slot == 2) return textureGrad(uPicture[1], uv, dx, dy).rgb;
    if (slot == 3) return textureGrad(uPicture[2], uv, dx, dy).rgb;
    return textureGrad(uPicture[3], uv, dx, dy).rgb;
  }

  void main() {
    float day = dayAt(vWorld.xz);
    vec3 fogCol = mix(uFog[0], uFog[1], day);
    float gone = 1.0 - (1.0 - fogAt(vWorld, cameraPosition)) * (1.0 - quietAt(gl_FragCoord.xy));
    vec2 dx = dFdx(vWorld.xz);
    vec2 dy = dFdy(vWorld.xz);
    if (gone > 0.992) {
      outColor = vec4(toScreen(fogCol), 1.0);
      return;
    }

    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float h = vPin.r;
    float glow = max(vPin.g - 0.035, 0.0);
    float open = floor(vPin.b) / 255.0;   // how much sky this pin sees
    float haze = max(fract(vPin.b) * 2.0 - 0.04, 0.0);   // light spilling over from pins nearby
    int slot = int(floor(vPin.a));
    float shown = slot > 0 ? fract(vPin.a) / 0.999 * uReady[slot - 1] : 0.0;
    float top = smoothstep(0.35, 0.95, N.y);

    // contact shade from the four neighbours
    float hE = heightAt(vCell + ivec2(1, 0));
    float hW = heightAt(vCell + ivec2(-1, 0));
    float hS = heightAt(vCell + ivec2(0, 1));
    float hN = heightAt(vCell + ivec2(0, -1));
    vec4 rise = max(vec4(hE, hW, hS, hN) - h, 0.0) / uPitch;
    vec4 edge = vec4(0.5 - vLocal.x, 0.5 + vLocal.x, 0.5 - vLocal.y, 0.5 + vLocal.y);
    vec4 tight = (rise / (rise + 1.1)) * exp(-edge * 2.6);
    float aoTop = 1.0 - 0.62 * clamp(tight.x + tight.y + tight.z + tight.w, 0.0, 1.0);

    // the neighbour this side faces; below its top we are inside the gap
    vec2 an = abs(N.xz);
    float hSide = an.x > an.y ? (N.x > 0.0 ? hE : hW) : (N.z > 0.0 ? hS : hN);
    float above = vWorld.y - hSide;
    float aoSide = mix(mix(0.10, 0.42, day), 1.0, smoothstep(-0.25, 1.9, above));
    float ao = mix(aoSide, aoTop, top) * mix(0.35, 1.0, open);

    // long shadows: walk the height field toward the light
    float facing = max(dot(N, uSunDir), 0.0);
    float lit = 1.0;
    #if SHADOW_STEPS > 0
    if (facing > 0.0 && gone < 0.85) {
      vec3 p = vWorld + N * 0.06;
      float t = 0.55 * uPitch;
      for (int i = 0; i < SHADOW_STEPS; i++) {
        vec3 q = p + uSunDir * t;
        float over = heightAt(ivec2(floor((q.xz - uGrid.zw) / uPitch))) - q.y;
        lit = min(lit, 1.0 - smoothstep(-0.12 - t * 0.02, 0.22 + t * 0.05, over));
        t += (0.62 + t * 0.09) * SHADOW_STRIDE * uPitch;
      }
    }
    #endif

    vec4 tint = texelFetch(uTint, vCell, 0);
    tint.rgb *= tint.rgb;
    float grain = fract(sin(dot(vec2(vCell), vec2(12.9898, 78.233))) * 43758.5453);
    vec3 albedo = mix(uPinCol[0], uPinCol[1], day) * (0.90 + 0.20 * grain);
    albedo = mix(albedo, mix(tint.rgb, mix(vec3(1.0), tint.rgb, 0.62), day), tint.a);

    vec3 sky = mix(uHorizon[0], uHorizon[1], day);
    vec3 zenith = mix(uZenith[0], uZenith[1], day);
    vec3 ground = mix(uFloor[0], uFloor[1], day);
    vec3 ambient = mix(mix(ground, sky, 0.5 + 0.5 * N.y), zenith, max(N.y, 0.0) * 0.6);
    vec3 col = albedo * (ambient * 2.2 * ao + mix(uSunCol[0], uSunCol[1], day) * facing * lit * mix(1.0, ao, 0.35));
    float fres = 0.035 + 0.965 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    col += studio(reflect(-V, N), day) * fres * ao * mix(1.0, 0.45, day);
    col *= mix(1.0, mix(0.55, 0.93, day), uCalm * (1.0 - tint.a));

    // the big key is a lamp...
    vec3 toKey = uKey.xyz - vWorld;
    float dKey = length(toKey);
    float reach = uKeyLight / (1.0 + dKey * dKey * 0.018);
    float wrap = max((dot(N, toKey / dKey) + 0.25) / 1.25, 0.0);
    col += (albedo * 5.0 + 0.004) * uKeyCol * reach * wrap * ao * mix(1.0, 0.25, day);
    // ...and it shades what it stands on
    vec2 box = abs(vWorld.xz - uKey.xz) - uKey.w * 0.92;
    float under = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0);
    float lift = clamp((uKey.y - uKey.w * 0.4 - uKeyFloor) / 9.0, 0.0, 1.0);
    col *= 1.0 - (1.0 - smoothstep(-0.5, mix(1.8, 8.0, lift), under)) * mix(0.62, 0.0, lift);

    // light under the board escapes through the gaps, grazes the sides and rims the tops
    ivec2 beside = vCell + ivec2(N.x > 0.5 ? 1 : N.x < -0.5 ? -1 : 0, N.z > 0.5 ? 1 : N.z < -0.5 ? -1 : 0);
    float leak = max(glow, texelFetch(uState, clamp(beside, ivec2(0), ivec2(uGrid.xy) - 1), 0).g - 0.035);
    vec3 glowCol = mix(uGlow[0], uGlow[1], day);
    float side = (1.0 - top) * exp(-max(above, 0.0) * 0.85) * smoothstep(-2.6, 0.05, above);
    float rim = (1.0 - top) * smoothstep(0.02, 0.6, N.y) * 0.8;
    col += glowCol * leak * (side * 1.25 + rim);
    col += glowCol * glow * top * (0.05 + 0.32 * pow(max(abs(vLocal.x), abs(vLocal.y)) * 2.0, 5.0));
    col += (albedo * 1.4 + 0.01) * glowCol * haze * ao * mix(0.55, 0.25, day);

    vec3 screen = film(col, day);

    // pictures are shown like a print on the pins, not re-lit into mud
    if (shown > 0.001 && slot > 0) {
      vec4 f = uFrame[slot - 1];
      vec2 uv = (uGrid.zw + (vec2(vCell) + 0.5 + vLocal) * uPitch - f.xy) * f.zw;
      vec3 pic = pow(picture(slot, uv, dx * f.zw, dy * f.zw), vec3(2.2));
      float face = smoothstep(0.05, 0.62, N.y);   // a pin's bevel belongs to its picture, not to the gap
      float shade = mix(mix(0.66, 0.88, smoothstep(0.0, 1.6, above)), mix(0.80, 1.0, lit) * mix(0.75, 1.0, aoTop), face) * mix(0.93, 1.0, top);
      shade *= 1.0 - 0.13 * smoothstep(0.445, 0.5, max(abs(vLocal.x), abs(vLocal.y))) * face;   // a hairline between pins
      vec3 print = pic * shade + glowCol * (leak * side * 0.8 * (1.0 - face) + glow * 0.10 * face);
      screen = mix(screen, print, shown);
    }

    outColor = vec4(toScreen(mix(screen, fogCol, gone)), 1.0);
  }
`;

const floorVertex = /* glsl */ `
  precision highp float;
  in vec3 position;
  uniform mat4 projectionMatrix;
  uniform mat4 viewMatrix;
  out vec3 vWorld;
  void main() {
    vWorld = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const floorFragment = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec3 vWorld;
  uniform vec3 cameraPosition;
  uniform sampler2D uState;
  uniform vec4 uGrid;
  uniform float uPitch;
  uniform vec3 uGlow[2];
  out vec4 outColor;
  ${lightGLSL}
  void main() {
    float day = dayAt(vWorld.xz);
    ivec2 c = clamp(ivec2(floor((vWorld.xz - uGrid.zw) / uPitch)), ivec2(0), ivec2(uGrid.xy) - 1);
    vec3 col = mix(uFloor[0] * 0.5, uFloor[1] * 0.95, day) + mix(uGlow[0], uGlow[1], day) * texelFetch(uState, c, 0).g * 1.1;
    float fog = 1.0 - (1.0 - fogAt(vWorld, cameraPosition)) * (1.0 - quietAt(gl_FragCoord.xy));
    outColor = vec4(toScreen(mix(film(col, day), mix(uFog[0], uFog[1], day), fog)), 1.0);
  }
`;

/** Pins closer to the camera than this get the rounder model. */
const NEAR = 62;

export class Pins {
  readonly group = new Group();
  /** r height, g light, b openness + haze, a picture slot + how much it shows */
  readonly state: Float32Array;
  /** rgb tint, a amount */
  readonly tint: Uint8Array;
  readonly material: RawShaderMaterial;
  private readonly stateTex: DataTexture;
  private readonly tintTex: DataTexture;
  private readonly near: InstancedBufferGeometry;
  private readonly far: InstancedBufferGeometry;
  private readonly floor: Mesh<BufferGeometry, RawShaderMaterial>;
  private readonly grid: Grid;

  constructor(grid: Grid, shared: Record<string, IUniform>, opts: { round: number; shadowSteps: number }) {
    this.grid = grid;
    this.state = new Float32Array(grid.count * 4);
    this.tint = new Uint8Array(grid.count * 4);
    this.stateTex = new DataTexture(this.state, grid.cols, grid.rows, RGBAFormat, FloatType);
    this.stateTex.minFilter = this.stateTex.magFilter = NearestFilter;
    this.tintTex = new DataTexture(this.tint, grid.cols, grid.rows, RGBAFormat);
    this.tintTex.minFilter = this.tintTex.magFilter = NearestFilter;
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: vertex,
      fragmentShader: fragment,
      defines: shadowDefines(opts.shadowSteps),
      uniforms: {
        ...shared,
        uState: { value: this.stateTex },
        uTint: { value: this.tintTex },
        uGrid: { value: new Vector4(grid.cols, grid.rows, grid.left, grid.far) },
        uPitch: { value: grid.pitch },
        uBase: { value: FLOOR - 0.5 },
      },
    });
    this.near = this.instanced(opts.round, 2);
    this.far = this.instanced(1, 1);

    const geo = new BufferGeometry();
    const [x0, z0, x1, z1] = [grid.left, grid.far, -grid.left, -grid.far];
    geo.setAttribute("position", new BufferAttribute(new Float32Array([x0, FLOOR, z1, x1, FLOOR, z1, x1, FLOOR, z0, x0, FLOOR, z0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.floor = new Mesh(geo, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: floorVertex, fragmentShader: floorFragment, uniforms: this.material.uniforms }));
    this.floor.frustumCulled = false;
    this.group.add(this.floor);
  }

  private instanced(cornerSteps: number, bevelSteps: number) {
    const { pos, nor, bottom, idx } = pinGeometry(cornerSteps, bevelSteps);
    const geo = new InstancedBufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute("aBottom", new BufferAttribute(new Float32Array(bottom), 1));
    geo.setIndex(idx);
    const cells = new InstancedBufferAttribute(new Float32Array(this.grid.count * 2), 2);
    cells.setUsage(DynamicDrawUsage);
    geo.setAttribute("aCell", cells);
    geo.instanceCount = 0;
    const mesh = new Mesh(geo, this.material);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return geo;
  }

  /** Picks the pins worth drawing from here: skips what's off screen, saves the round model for close ones. */
  cull(viewProjection: Matrix4, eye: { x: number; y: number; z: number }) {
    const { grid, near, far, state } = this;
    const m = viewProjection.elements;
    const a = near.getAttribute("aCell") as InstancedBufferAttribute;
    const b = far.getAttribute("aCell") as InstancedBufferAttribute;
    const na = a.array as Float32Array;
    const fa = b.array as Float32Array;
    let n = 0;
    let f = 0;
    const slack = 1.5 * grid.pitch;
    for (let i = 0; i < grid.count; i++) {
      const x = cellX(grid, i);
      const z = cellZ(grid, i);
      const y = state[i * 4];
      const w = m[3] * x + m[7] * y + m[11] * z + m[15];
      // a pin is a column, so test its top with room for its foot
      const px = m[0] * x + m[4] * y + m[8] * z + m[12];
      const py = m[1] * x + m[5] * y + m[9] * z + m[13];
      const room = slack * Math.max(Math.abs(m[0]), Math.abs(m[5]));
      const foot = (y - FLOOR) * Math.abs(m[5]);
      if (w < -slack || px < -w - room || px > w + room || py > w + room + foot || py < -w - room) continue;
      const c = i % grid.cols;
      const r = (i - c) / grid.cols;
      const dx = x - eye.x;
      const dy = y - eye.y;
      const dz = z - eye.z;
      if (dx * dx + dy * dy + dz * dz < NEAR * NEAR) {
        na[n * 2] = c;
        na[n * 2 + 1] = r;
        n++;
      } else {
        fa[f * 2] = c;
        fa[f * 2 + 1] = r;
        f++;
      }
    }
    near.instanceCount = n;
    far.instanceCount = f;
    a.clearUpdateRanges();
    b.clearUpdateRanges();
    a.addUpdateRange(0, n * 2);
    b.addUpdateRange(0, f * 2);
    a.needsUpdate = b.needsUpdate = true;
  }

  upload(tints: boolean) {
    this.stateTex.needsUpdate = true;
    if (tints) this.tintTex.needsUpdate = true;
  }

  setShadows(steps: number) {
    this.material.defines = shadowDefines(steps);
    this.material.needsUpdate = true;
  }

  dispose() {
    this.near.dispose();
    this.far.dispose();
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.material.dispose();
    this.stateTex.dispose();
    this.tintTex.dispose();
  }
}

/** Fewer steps take longer strides, so shadows keep their length on slower machines. */
const shadowDefines = (steps: number) => ({ SHADOW_STEPS: steps, SHADOW_STRIDE: (steps ? Math.max(1, 14 / steps) : 1).toFixed(2) });
