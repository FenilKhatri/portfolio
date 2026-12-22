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
  RedFormat,
  RGBAFormat,
  UnsignedByteType,
  Vector4,
} from "three";
import type { IUniform, Matrix4, PixelFormat, TextureDataType, WebGLRenderer } from "three";
import type { Board } from "./board.ts";
import { LightMaps, LOWEST, SPAN } from "./lightmaps.ts";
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

/*
 * Light is worked out here, per corner of a pin, with everything that varies slowly. What needs finer
 * detail comes from two small maps (lightmaps.ts), so the pixels are left with a lookup and a little
 * arithmetic.
 */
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
  uniform vec3 cameraPosition;
  uniform sampler2D uHeight;
  uniform sampler2D uInfo;     // r light (square root of a quarter), g how much a picture shows, b which one
  uniform sampler2D uTint;
  uniform sampler2D uAir;
  uniform vec4 uGrid;          // cols, rows, left, far
  uniform float uPitch;
  uniform float uBase;
  uniform float uInset;        // half a texel of the shade map, so a pin never reads its neighbour's shade
  uniform float uReady[4];     // how far each picture has faded in since it loaded
  uniform vec4 uFrame[4];      // world rect of each picture: x, z, 1 / width, 1 / depth
  uniform vec3 uPinCol[2];
  uniform mediump vec3 uGlow[2];
  uniform float uCalm;         // dims the board when something on it matters more
  uniform vec4 uKey;           // centre xyz, half size
  uniform vec3 uKeyCol;
  uniform float uKeyLight;
  uniform float uKeyFloor;
  // no "flat" ones among these: browsers on Windows and Mac need a slow detour for them
  out vec3 vNormal;
  out vec3 vView;
  out vec2 vLocal;
  out vec2 vMap;
  out vec2 vPicture;
  out vec3 vAmbient;
  out vec3 vSun;
  out vec3 vLamp;
  out vec4 vFog;               // rgb the haze here, a how much of it
  out vec3 vHere;              // day, openness, gloss
  out vec4 vBeside;            // for the neighbour across and the one along: height above it, light leaking from it
  out vec3 vPin;               // picture slot, how much it shows, light under the pin
  ${lightGLSL}

  float lightOf(vec4 info) { return info.r * info.r * 4.0; }

  void main() {
    ivec2 cell = ivec2(aCell);
    float h = texelFetch(uHeight, cell, 0).r;
    vec2 middle = uGrid.zw + (aCell + 0.5) * uPitch;

    // pins that the haze or a text swallows whole are not drawn at all
    vec4 clip = projectionMatrix * viewMatrix * vec4(middle.x, h, middle.y, 1.0);
    if (max(fogAt(vec3(middle.x, h, middle.y), cameraPosition), quietAt(clip.xy / clip.w)) > 0.985) {
      gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
      return;
    }

    vec4 info = texelFetch(uInfo, cell, 0);
    int slot = int(info.b * 255.0 + 0.5);
    float shown = slot > 0 ? info.g * uReady[slot - 1] : 0.0;
    // pins showing a picture square off and close ranks, so the picture reads as one sheet
    vec2 square = sign(position.xz) * 0.5;   // every outline point belongs to a corner
    vec2 local = mix(position.xz * 0.915, square, shown);

    // the two neighbours of this corner; the pixels pick the one their side faces
    ivec2 way = ivec2(position.x > 0.0 ? 1 : -1, position.z > 0.0 ? 1 : -1);
    ivec2 across = cell + ivec2(way.x, 0);
    ivec2 along = cell + ivec2(0, way.y);
    bool endX = across.x < 0 || across.x >= int(uGrid.x);
    bool endZ = along.y < 0 || along.y >= int(uGrid.y);
    vec2 hSide = vec2(endX ? -50.0 : texelFetch(uHeight, across, 0).r, endZ ? -50.0 : texelFetch(uHeight, along, 0).r);

    vec3 w;
    w.xz = middle + local * uPitch;
    // a column reaches down as far as anyone can see between the pins around it, and no further
    vec4 air = texelFetch(uAir, cell, 0);
    float foot = max(min(air.b * SPAN + LOWEST, min(hSide.x, hSide.y)) - 1.4 * uPitch, uBase);
    w.y = mix(h + position.y * uPitch * mix(1.0, 0.45, shown), foot, aBottom);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);

    vec3 N = mix(normal, vec3(0.0, 1.0, 0.0), shown * step(0.02, normal.y) * 0.92);
    float top = step(0.5, normal.y);
    float day = dayAt(w.xz);
    float open = mix(0.35, 1.0, air.r);          // how much sky this pin sees
    float haze = max(air.g * 2.0 - 0.04, 0.0);   // light spilling over from pins nearby
    float glow = max(lightOf(info) - 0.035, 0.0);
    vec2 beside = vec2(endX ? 0.0 : lightOf(texelFetch(uInfo, across, 0)), endZ ? 0.0 : lightOf(texelFetch(uInfo, along, 0)));

    vec4 tint = texelFetch(uTint, cell, 0);
    tint.rgb *= tint.rgb;
    float grain = fract(sin(dot(aCell, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 albedo = mix(uPinCol[0], uPinCol[1], day) * (0.90 + 0.20 * grain);
    albedo = mix(albedo, mix(tint.rgb, mix(vec3(1.0), tint.rgb, 0.62), day), tint.a);

    vec3 sky = mix(uHorizon[0], uHorizon[1], day);
    vec3 zenith = mix(uZenith[0], uZenith[1], day);
    vec3 ground = mix(uFloor[0], uFloor[1], day);
    vec3 ambient = mix(mix(ground, sky, 0.5 + 0.5 * N.y), zenith, max(N.y, 0.0) * 0.6);
    float calm = mix(1.0, mix(0.55, 0.93, day), uCalm * (1.0 - tint.a));

    // the big key shades what it stands on...
    vec2 box = abs(w.xz - uKey.xz) - uKey.w * 0.92;
    float under = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0);
    float lift = clamp((uKey.y - uKey.w * 0.4 - uKeyFloor) / 9.0, 0.0, 1.0);
    float shaded = 1.0 - (1.0 - smoothstep(-0.5, mix(1.8, 8.0, lift), under)) * mix(0.62, 0.0, lift);
    // ...and is a lamp
    vec3 toKey = uKey.xyz - w;
    float dKey = length(toKey);
    float reach = uKeyLight / (1.0 + dKey * dKey * 0.018);
    float wrap = max((dot(N, toKey / dKey) + 0.25) / 1.25, 0.0);
    vec3 glowCol = mix(uGlow[0], uGlow[1], day);

    vAmbient = albedo * ambient * 2.2 * open * calm * shaded;
    vSun = albedo * mix(uSunCol[0], uSunCol[1], day) * max(dot(N, uSunDir), 0.0) * calm * shaded;
    vLamp = (albedo * 5.0 + 0.004) * uKeyCol * reach * wrap * open * mix(1.0, 0.25, day) * shaded
          + (albedo * 1.4 + 0.01) * glowCol * haze * open * mix(0.55, 0.25, day);
    vHere = vec3(day, open, open * mix(1.0, 0.45, day) * calm * shaded);
    vBeside = vec4(w.y - hSide, max(vec2(glow), beside - 0.035));
    vPin = vec3(float(slot), shown, glow);

    vNormal = N;
    vView = normalize(cameraPosition - w);
    vLocal = mix(position.xz, square, shown);
    // tops look up their own shade; a side looks up how much sun reaches the pin in front of it
    vec2 inside = clamp(vLocal, vec2(-0.5 + uInset), vec2(0.5 - uInset));
    vec2 dir = abs(position.x) > abs(position.z) ? vec2(way.x, 0.0) : vec2(0.0, way.y);
    vec2 onto = aCell + 0.5 + (top > 0.5 ? inside : dir + clamp(vLocal - dir, vec2(-0.5 + uInset), vec2(0.5 - uInset)));
    vMap = onto / uGrid.xy;
    vPicture = slot > 0 ? (uGrid.zw + (aCell + 0.5 + vLocal) * uPitch - uFrame[slot - 1].xy) * uFrame[slot - 1].zw : vec2(0.0);
    clip = gl_Position;
    vFog = vec4(mix(uFog[0], uFog[1], day), 1.0 - (1.0 - fogAt(w, cameraPosition)) * (1.0 - quietAt(clip.xy / clip.w)));
  }
`;

const fragment = /* glsl */ `
  precision mediump float;   // colours do with half; phones are twice as fast then
  precision highp int;
  in vec3 vNormal;
  in vec3 vView;
  in vec2 vLocal;
  in highp vec2 vMap;
  in highp vec2 vPicture;
  in vec3 vAmbient;
  in vec3 vSun;
  in vec3 vLamp;
  in vec4 vFog;
  in vec3 vHere;
  in vec4 vBeside;
  in vec3 vPin;
  uniform sampler2D uShade;    // r how much sun reaches a top, g contact shade from taller neighbours
  uniform sampler2D uPicture[4];
  uniform mediump vec3 uGlow[2];
  out vec4 outColor;
  ${lightGLSL}

  vec3 picture(int slot, highp vec2 dx, highp vec2 dy) {
    if (slot == 1) return textureGrad(uPicture[0], vPicture, dx, dy).rgb;
    if (slot == 2) return textureGrad(uPicture[1], vPicture, dx, dy).rgb;
    if (slot == 3) return textureGrad(uPicture[2], vPicture, dx, dy).rgb;
    return textureGrad(uPicture[3], vPicture, dx, dy).rgb;
  }

  void main() {
    // a little sharper than the books say: these are screenshots with small text
    highp vec2 dx = dFdx(vPicture) * 0.72;
    highp vec2 dy = dFdy(vPicture) * 0.72;
    vec2 map = texture(uShade, vMap).rg;
    vec3 N = normalize(vNormal);
    vec2 beside = abs(N.x) > abs(N.z) ? vBeside.xz : vBeside.yw;
    float above = beside.x;
    float leak = beside.y;
    float day = vHere.x;
    float shown = vPin.y;
    float glow = vPin.z;
    float top = smoothstep(0.35, 0.95, N.y);
    vec3 glowCol = mix(uGlow[0], uGlow[1], day);
    float side = (1.0 - top) * exp(-max(above, 0.0) * 0.85) * smoothstep(-2.6, 0.05, above);
    vec3 screen = vec3(0.0);

    if (shown < 0.999) {
      vec3 V = normalize(vView);
      // inside the gap between two pins it is dark
      float ao = mix(mix(mix(0.10, 0.42, day), 1.0, smoothstep(-0.25, 1.9, above)), map.g, top);
      float lit = mix(smoothstep(-0.1, 0.35, above) * mix(map.r, 1.0, smoothstep(0.5, 4.0, above)), map.r, top);
      vec3 col = vAmbient * ao + vSun * lit * mix(1.0, ao * vHere.y, 0.35) + vLamp * ao;
      float graze = 1.0 - max(dot(N, V), 0.0);
      float graze2 = graze * graze;
      col += studio(reflect(-V, N), day) * (0.035 + 0.965 * graze2 * graze2 * graze) * ao * vHere.z;
      // light under the board escapes through the gaps, grazes the sides and rims the tops
      float rim = (1.0 - top) * smoothstep(0.02, 0.6, N.y) * 0.8;
      float corner = max(abs(vLocal.x), abs(vLocal.y)) * 2.0;
      float corner2 = corner * corner;
      col += glowCol * (leak * (side * 1.25 + rim) + glow * top * (0.05 + 0.32 * corner2 * corner2 * corner));
      screen = film(max(col, 0.0), day);
    }

    // pictures are shown like a print on the pins, not re-lit into mud
    if (shown > 0.001) {
      vec3 pic = pow(picture(int(vPin.x + 0.5), dx, dy), vec3(2.2));
      float face = smoothstep(0.05, 0.62, N.y);   // a pin's bevel belongs to its picture, not to the gap
      float tone = mix(mix(0.66, 0.88, smoothstep(0.0, 1.6, above)), mix(0.80, 1.0, map.r) * mix(0.75, 1.0, map.g), face) * mix(0.93, 1.0, top);
      tone *= 1.0 - 0.13 * smoothstep(0.445, 0.5, max(abs(vLocal.x), abs(vLocal.y))) * face;   // a hairline between pins
      screen = mix(screen, pic * tone + glowCol * (leak * side * 0.8 * (1.0 - face) + glow * 0.10 * face), shown);
    }

    // on a silhouette the pixel's middle can lie just outside the key, where interpolated values overshoot
    outColor = vec4(toScreen(mix(screen, vFog.rgb, clamp(vFog.a, 0.0, 1.0))), 1.0);
  }
`;

const floorVertex = /* glsl */ `
  precision highp float;
  in vec3 position;
  uniform mat4 projectionMatrix;
  uniform mat4 viewMatrix;
  out vec3 vWorld;
  out vec4 vClip;
  void main() {
    vWorld = position;
    gl_Position = vClip = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }
`;

const floorFragment = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  in vec3 vWorld;
  in vec4 vClip;
  uniform vec3 cameraPosition;
  uniform sampler2D uInfo;
  uniform vec4 uGrid;
  uniform float uPitch;
  uniform mediump vec3 uGlow[2];
  out vec4 outColor;
  ${lightGLSL}
  void main() {
    float day = dayAt(vWorld.xz);
    float fog = 1.0 - (1.0 - fogAt(vWorld, cameraPosition)) * (1.0 - quietAt(vClip.xy / vClip.w));
    if (fog > 0.99) {
      outColor = vec4(toScreen(mix(uFog[0], uFog[1], day)), 1.0);
      return;
    }
    ivec2 c = clamp(ivec2(floor((vWorld.xz - uGrid.zw) / uPitch)), ivec2(0), ivec2(uGrid.xy) - 1);
    float light = texelFetch(uInfo, c, 0).r;
    vec3 col = mix(uFloor[0] * 0.5, uFloor[1] * 0.95, day) + mix(uGlow[0], uGlow[1], day) * light * light * 4.4;
    outColor = vec4(toScreen(mix(film(col, day), mix(uFog[0], uFog[1], day), fog)), 1.0);
  }
`;

/** Pins drawn at least this wide, in pixels, get the rounder model. */
const ROUND_FROM = 22;

export class Pins {
  readonly group = new Group();
  readonly maps: LightMaps;
  private readonly material: RawShaderMaterial;
  private readonly textures: DataTexture[];
  private readonly near: InstancedBufferGeometry;
  private readonly far: InstancedBufferGeometry;
  private readonly floor: Mesh<BufferGeometry, RawShaderMaterial>;
  private readonly board: Board;

  constructor(board: Board, shared: Record<string, IUniform>, opts: { round: number; sub: number; steps: number }) {
    const { grid } = board;
    this.board = board;
    const texture = (data: Float32Array | Uint8Array, format: PixelFormat, type: TextureDataType) => {
      const t = new DataTexture(data as BufferSource as Uint8Array, grid.cols, grid.rows, format, type);
      t.minFilter = t.magFilter = NearestFilter;
      return t;
    };
    this.textures = [texture(board.drawn, RedFormat, FloatType), texture(board.info, RGBAFormat, UnsignedByteType), texture(board.tint, RGBAFormat, UnsignedByteType)];
    const inputs = { uHeight: { value: this.textures[0] }, uInfo: { value: this.textures[1] }, uPitch: { value: grid.pitch }, uSunDir: shared.uSunDir };
    this.maps = new LightMaps(grid, inputs, opts);
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: vertex,
      fragmentShader: fragment,
      defines: { LOWEST: LOWEST.toFixed(1), SPAN: SPAN.toFixed(1) },
      uniforms: {
        ...shared,
        ...inputs,
        uTint: { value: this.textures[2] },
        uAir: { value: this.maps.air.texture },
        uShade: { value: this.maps.shade.texture },
        uInset: { value: 0.5 / opts.sub },
        uGrid: { value: new Vector4(grid.cols, grid.rows, grid.left, grid.far) },
        uBase: { value: FLOOR - 0.5 },
      },
    });
    this.near = this.instanced(opts.round, 2, 1);
    this.far = this.instanced(1, 1, 2);

    const geo = new BufferGeometry();
    const [x0, z0, x1, z1] = [grid.left, grid.far, -grid.left, -grid.far];
    geo.setAttribute("position", new BufferAttribute(new Float32Array([x0, FLOOR, z1, x1, FLOOR, z1, x1, FLOOR, z0, x0, FLOOR, z0]), 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.floor = new Mesh(geo, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: floorVertex, fragmentShader: floorFragment, uniforms: this.material.uniforms }));
    this.floor.frustumCulled = false;
    this.floor.renderOrder = 3; // last: only the gaps between the pins are left for it
    this.group.add(this.floor);
  }

  private instanced(cornerSteps: number, bevelSteps: number, order: number) {
    const { pos, nor, bottom, idx } = pinGeometry(cornerSteps, bevelSteps);
    const geo = new InstancedBufferGeometry();
    geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute("aBottom", new BufferAttribute(new Float32Array(bottom), 1));
    geo.setIndex(idx);
    const cells = new InstancedBufferAttribute(new Float32Array(this.board.grid.count * 2), 2);
    cells.setUsage(DynamicDrawUsage);
    geo.setAttribute("aCell", cells);
    geo.instanceCount = 0;
    const mesh = new Mesh(geo, this.material);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    return geo;
  }

  /**
   * Picks the pins worth drawing from here, nearest row first, so that what stands in front hides the
   * rest before it is shaded. `scale` is how many pixels one unit measures at a distance of one, `quiet`
   * the part of the screen, in clip space, where nothing of the board shows.
   */
  cull(viewProjection: Matrix4, scale: number, quiet: Vector4 | null) {
    const { near, far } = this;
    const { grid, drawn: height } = this.board;
    const m = viewProjection.elements;
    const a = near.getAttribute("aCell") as InstancedBufferAttribute;
    const b = far.getAttribute("aCell") as InstancedBufferAttribute;
    const na = a.array as Float32Array;
    const fa = b.array as Float32Array;
    let n = 0;
    let f = 0;
    const slack = 1.5 * grid.pitch;
    const room = slack * Math.max(Math.abs(m[0]), Math.abs(m[5]));
    const tall = Math.abs(m[5]);
    const roundTo = (scale * grid.pitch) / ROUND_FROM;
    for (let r = grid.rows - 1; r >= 0; r--) {
      const z = grid.far + (r + 0.5) * grid.pitch;
      for (let c = 0, i = r * grid.cols; c < grid.cols; c++, i++) {
        const x = grid.left + (c + 0.5) * grid.pitch;
        const y = height[i];
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        // a pin is a column, so test its top with room for its foot
        const px = m[0] * x + m[4] * y + m[8] * z + m[12];
        if (w < -slack || px < -w - room || px > w + room) continue;
        const py = m[1] * x + m[5] * y + m[9] * z + m[13];
        if (py > w + room + (y - FLOOR) * tall || py < -w - room) continue;
        if (quiet && w > 0 && py < quiet.w * w && py > quiet.y * w && px > quiet.x * w && px < quiet.z * w) continue;
        if (w < roundTo) {
          na[n++] = c;
          na[n++] = r;
        } else {
          fa[f++] = c;
          fa[f++] = r;
        }
      }
    }
    near.instanceCount = n / 2;
    far.instanceCount = f / 2;
    a.clearUpdateRanges();
    b.clearUpdateRanges();
    if (n) a.addUpdateRange(0, n);
    if (f) b.addUpdateRange(0, f);
    a.needsUpdate = n > 0;
    b.needsUpdate = f > 0;
  }

  /** Hands the board's new state to the graphics chip, if there is any, and has its light worked out again. */
  upload(renderer: WebGLRenderer) {
    const { board } = this;
    if (!board.changed) return;
    this.textures[0].needsUpdate = this.textures[1].needsUpdate = true;
    if (board.tintChanged) this.textures[2].needsUpdate = true;
    board.changed = board.tintChanged = false;
    this.maps.render(renderer);
  }

  dispose() {
    this.near.dispose();
    this.far.dispose();
    this.floor.geometry.dispose();
    this.floor.material.dispose();
    this.material.dispose();
    this.maps.dispose();
    for (const t of this.textures) t.dispose();
  }
}
