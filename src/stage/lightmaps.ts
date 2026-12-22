import { BufferAttribute, BufferGeometry, Camera, GLSL3, LinearFilter, Mesh, NearestFilter, RawShaderMaterial, RGBAFormat, Scene, Vector2, WebGLRenderTarget } from "three";
import type { IUniform, WebGLRenderer } from "three";
import type { Grid } from "./grid.ts";

const cover = /* glsl */ `
  in vec3 position;
  void main() { gl_Position = vec4(position, 1.0); }
`;

const common = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  uniform sampler2D uHeight;
  uniform sampler2D uInfo;
  uniform vec2 uSize;   // pins across, pins deep
  out vec4 outColor;
  float heightAt(ivec2 c) {
    if (c.x < 0 || c.y < 0 || c.x >= int(uSize.x) || c.y >= int(uSize.y)) return -50.0;
    return texelFetch(uHeight, c, 0).r;
  }
`;

/** Heights are stored in a byte from LOWEST up, in steps of a sixth. */
export const LOWEST = -5;
export const SPAN = 42;

/** One texel per pin. r: how much sky it sees. g: light spilling over from the pins around it. b: the lowest of them. */
const air = /* glsl */ `
  ${common}
  void main() {
    ivec2 c = ivec2(gl_FragCoord.xy);
    ivec2 last = ivec2(uSize) - 1;
    float height = 0.0;
    float light = 0.0;
    float low = 1e3;
    for (int z = -RADIUS; z <= RADIUS; z++) for (int x = -RADIUS; x <= RADIUS; x++) {
      ivec2 q = clamp(c + ivec2(x, z), ivec2(0), last);
      float h = texelFetch(uHeight, q, 0).r;
      height += h;
      low = min(low, h);
      float l = texelFetch(uInfo, q, 0).r;
      light += l * l * 4.0;
    }
    float n = float((2 * RADIUS + 1) * (2 * RADIUS + 1));
    float open = clamp(1.0 - (height / n - texelFetch(uHeight, c, 0).r) * 0.34, 0.0, 1.0);
    outColor = vec4(open, min(light / n * 0.5, 1.0), floor((low - LOWEST) / SPAN * 255.0) / 255.0, 1.0);
  }
`;

/** A few texels per pin, for its top. r: how much sun reaches it. g: contact shade from taller neighbours. */
const shade = /* glsl */ `
  ${common}
  uniform vec3 uSunDir;
  uniform float uPitch;
  void main() {
    vec2 at = gl_FragCoord.xy / SUB;   // in pins
    ivec2 c = ivec2(floor(at));
    vec2 local = at - vec2(c) - 0.5;
    float h = heightAt(c);
    vec4 rise = max(vec4(heightAt(c + ivec2(1, 0)), heightAt(c + ivec2(-1, 0)), heightAt(c + ivec2(0, 1)), heightAt(c + ivec2(0, -1))) - h, 0.0) / uPitch;
    vec4 edge = vec4(0.5 - local.x, 0.5 + local.x, 0.5 - local.y, 0.5 + local.y);
    vec4 tight = (rise / (rise + 1.1)) * exp(-edge * 2.6);
    float contact = 1.0 - 0.62 * clamp(tight.x + tight.y + tight.z + tight.w, 0.0, 1.0);

    // walk the height field toward the light
    float lit = 1.0;
    float t = 0.55 * uPitch;
    for (int i = 0; i < STEPS; i++) {
      float over = heightAt(ivec2(floor(at + uSunDir.xz * t / uPitch))) - (h + 0.06 + uSunDir.y * t);
      lit = min(lit, 1.0 - smoothstep(-0.12 - t * 0.02, 0.22 + t * 0.05, over));
      t += (0.62 + t * 0.09) * uPitch;
    }
    outColor = vec4(lit, contact, 0.0, 1.0);
  }
`;

/**
 * The board's light, worked out once per change at the board's own resolution. The screen then only
 * looks it up, so a big window costs no more light than a small one.
 */
export class LightMaps {
  readonly air: WebGLRenderTarget;
  readonly shade: WebGLRenderTarget;
  /** texels per pin and side in the shade map */
  readonly sub: number;
  /** both passes, for compiling them ahead of time */
  readonly scene = new Scene();
  readonly camera = new Camera();
  private readonly passes: { target: WebGLRenderTarget; mesh: Mesh<BufferGeometry, RawShaderMaterial> }[];

  constructor(grid: Grid, inputs: { uHeight: IUniform; uInfo: IUniform; uSunDir: IUniform; uPitch: IUniform }, opts: { sub: number; steps: number }) {
    this.sub = opts.sub;
    const target = (scale: number, filter: typeof NearestFilter | typeof LinearFilter) =>
      new WebGLRenderTarget(grid.cols * scale, grid.rows * scale, { format: RGBAFormat, minFilter: filter, magFilter: filter, depthBuffer: false, generateMipmaps: false });
    this.air = target(1, NearestFilter);
    this.shade = target(opts.sub, LinearFilter);
    const uSize = { value: new Vector2(grid.cols, grid.rows) };
    // one triangle that covers everything
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const pass = (target: WebGLRenderTarget, fragmentShader: string, defines: Record<string, string>) => {
      const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: cover, fragmentShader, defines, uniforms: { ...inputs, uSize }, depthTest: false, depthWrite: false });
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return { target, mesh };
    };
    this.passes = [
      pass(this.air, air, { RADIUS: String(Math.max(1, Math.round(2.6 / grid.pitch))), LOWEST: LOWEST.toFixed(1), SPAN: SPAN.toFixed(1) }),
      pass(this.shade, shade, { SUB: opts.sub.toFixed(1), STEPS: String(opts.steps) }),
    ];
  }

  render(renderer: WebGLRenderer) {
    for (const { target, mesh } of this.passes) {
      for (const p of this.passes) p.mesh.visible = p.mesh === mesh;
      renderer.setRenderTarget(target);
      renderer.render(this.scene, this.camera);
    }
    renderer.setRenderTarget(null);
  }

  dispose() {
    for (const { target, mesh } of this.passes) {
      target.dispose();
      mesh.material.dispose();
      mesh.geometry.dispose();
    }
  }
}
