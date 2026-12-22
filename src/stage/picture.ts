import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Camera,
  CustomBlending,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Mesh,
  NearestFilter,
  OneFactor,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from "three";
import type { PerspectiveCamera, Texture, WebGLRenderer } from "three";

const cover = /* glsl */ `
  in vec3 position;
  out vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position, 1.0);
  }
`;

const plain = /* glsl */ `
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uImage;
  uniform vec4 uPart;    // the part of the image that holds the picture: scale, and the last usable point
  uniform float uGain;
  out vec4 outColor;
  void main() { outColor = texture(uImage, min(vUv * uPart.xy, uPart.zw)) * uGain; }
`;

/** What the opening adds: a rush toward one point, a light that swallows everything, grain, dark corners and an unsteady lamp. */
const film = /* glsl */ `
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uImage;
  uniform vec4 uPart;
  uniform vec2 uAspect;
  uniform vec3 uRush;    // where to, how strong
  uniform vec4 uVeil;    // colour and strength
  uniform vec2 uGrain;   // strength, seed
  out vec4 outColor;
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec4 at(vec2 uv) { return texture(uImage, min(clamp(uv, 0.0, 1.0) * uPart.xy, uPart.zw)); }
  void main() {
    vec4 c = at(vUv);
    if (uRush.z > 0.002) {
      vec2 way = (uRush.xy - vUv) * uRush.z;
      float start = hash(gl_FragCoord.xy) * 0.125;
      c = vec4(0.0);
      for (int i = 0; i < 8; i++) c += at(vUv + way * (start + float(i) * 0.125));
      c *= 0.125;
    }
    vec2 p = (vUv - 0.5) * uAspect;
    float corner = smoothstep(0.35, 1.05, length(p));
    float lamp = 1.0 + (hash(vec2(uGrain.y, 7.0)) - 0.5) * 0.09 * uGrain.x;
    c.rgb *= mix(1.0, (1.0 - 0.62 * corner) * lamp, uGrain.x);
    c.rgb += (hash(gl_FragCoord.xy + uGrain.y * 131.0) - 0.5) * 0.085 * uGrain.x * c.a;
    c = mix(c, vec4(uVeil.rgb, 1.0), uVeil.a);
    outColor = vec4(max(c.rgb, 0.0), c.a);
  }
`;

/** Shifts of less than a pixel, spread evenly (Halton 2 and 3). */
const SHIFTS = [
  [0, 0],
  [-0.25, 0.1667],
  [0.25, -0.3889],
  [-0.375, -0.0556],
  [0.125, 0.2778],
  [-0.125, -0.2778],
  [0.375, 0.0556],
  [-0.4375, 0.3889],
] as const;

/**
 * Where the scene is drawn before it reaches the screen. A moving scene may use a part of it, so its
 * sharpness can change from frame to frame for free. A resting one gets every pixel the screen has,
 * and is then drawn a few more times, shifted by less than a pixel, and averaged: smooth edges that
 * cost nothing while anything moves.
 */
export class Picture {
  /** share of the screen's own pixels, per axis */
  share = 1;
  /** set while the opening plays */
  film: { rush: Vector3; veil: Vector4; grain: number } | null = null;
  /** device pixels per CSS pixel at a share of 1 */
  ratio = 1;

  private readonly renderer: WebGLRenderer;
  private readonly target: WebGLRenderTarget;
  private readonly sum: WebGLRenderTarget | null;
  private readonly passes: number;
  private taken = 0;
  private readonly stage = new Scene();
  private readonly lens = new Camera();
  private readonly quad: Mesh<BufferGeometry, RawShaderMaterial>;
  private readonly plain: RawShaderMaterial;
  private readonly cinema: RawShaderMaterial;
  private readonly add: RawShaderMaterial;
  private seed = 0;

  constructor(renderer: WebGLRenderer, samples: number) {
    this.renderer = renderer;
    this.passes = samples ? 4 : SHIFTS.length;
    this.target = new WebGLRenderTarget(4, 4, { samples, format: RGBAFormat, type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, resolveDepthBuffer: false });
    this.target.scissorTest = true;
    const deep = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
    this.sum = deep ? new WebGLRenderTarget(4, 4, { format: RGBAFormat, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false, generateMipmaps: false }) : null;
    const make = (fragmentShader: string, more: Record<string, { value: unknown }> = {}) =>
      new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: cover,
        fragmentShader,
        uniforms: { uImage: { value: this.target.texture }, uPart: { value: new Vector4(1, 1, 1, 1) }, uGain: { value: 1 }, ...more },
        depthTest: false,
        depthWrite: false,
      });
    this.plain = make(plain);
    this.add = make(plain);
    this.add.blending = CustomBlending;
    this.add.blendEquation = AddEquation;
    this.add.blendSrc = this.add.blendDst = this.add.blendSrcAlpha = this.add.blendDstAlpha = OneFactor;
    this.add.transparent = true;
    this.cinema = make(film, { uAspect: { value: new Vector2(1, 1) }, uRush: { value: new Vector3() }, uVeil: { value: new Vector4() }, uGrain: { value: new Vector2() } });
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new Mesh(geometry, this.plain);
    this.quad.frustumCulled = false;
    this.stage.add(this.quad);
  }

  /** Prepares the last step's shaders ahead of time. */
  compile() {
    for (const m of [this.plain, this.cinema, this.add]) {
      this.quad.material = m;
      this.renderer.compile(this.stage, this.lens);
    }
  }

  resize(width: number, height: number, ratio: number) {
    this.ratio = ratio;
    this.renderer.setDrawingBufferSize(width, height, ratio);
    const { width: w, height: h } = this.renderer.domElement;
    this.target.setSize(w, h);
    this.sum?.setSize(w, h);
    const aspect = w / h;
    (this.cinema.uniforms.uAspect.value as Vector2).set(Math.max(1, aspect), Math.max(1, 1 / aspect));
    this.taken = 0;
  }

  /** Draws the scene and shows it. */
  draw(scene: Scene, camera: PerspectiveCamera) {
    this.taken = 0;
    this.take(scene, camera, this.share);
    this.show(this.target.texture, 1);
  }

  /** Starts the refining over: something has changed. */
  disturb() {
    this.taken = 0;
  }

  /** Takes one more shifted picture of a resting scene. Returns true once the average is on screen. */
  refine(scene: Scene, camera: PerspectiveCamera): boolean {
    const { sum, renderer } = this;
    if (!sum || this.taken >= this.passes) return true;
    const { width, height } = this.target;
    const [sx, sy] = SHIFTS[this.taken];
    const m = camera.projectionMatrix.elements;
    const [m8, m9] = [m[8], m[9]];
    m[8] -= (sx * 2) / width;
    m[9] -= (sy * 2) / height;
    this.take(scene, camera, 1);
    m[8] = m8;
    m[9] = m9;
    renderer.setRenderTarget(sum);
    const keep = renderer.autoClear;
    renderer.autoClear = this.taken === 0;
    this.add.uniforms.uImage.value = this.target.texture;
    (this.add.uniforms.uPart.value as Vector4).set(1, 1, 1, 1);
    this.quad.material = this.add;
    renderer.render(this.stage, this.lens);
    renderer.autoClear = keep;
    renderer.setRenderTarget(null);
    this.taken++;
    if (this.taken < this.passes) return false;
    this.show(sum.texture, 1 / this.passes);
    return true;
  }

  private take(scene: Scene, camera: PerspectiveCamera, share: number) {
    const { target, renderer } = this;
    const w = Math.max(2, Math.round(target.width * share));
    const h = Math.max(2, Math.round(target.height * share));
    target.viewport.set(0, 0, w, h);
    target.scissor.set(0, 0, w, h);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    if (!target.samples) {
      // chips that draw in tiles needn't write the depth back to memory
      const gl = renderer.getContext() as WebGL2RenderingContext;
      gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
    }
    renderer.setRenderTarget(null);
    const part = [w / target.width, h / target.height, (w - 0.5) / target.width, (h - 0.5) / target.height] as const;
    (this.plain.uniforms.uPart.value as Vector4).set(...part);
    (this.cinema.uniforms.uPart.value as Vector4).set(...part);
  }

  private show(image: Texture, gain: number) {
    const { film } = this;
    const m = film ? this.cinema : this.plain;
    m.uniforms.uImage.value = image;
    m.uniforms.uGain.value = gain;
    if (film) {
      (m.uniforms.uRush.value as Vector3).copy(film.rush);
      (m.uniforms.uVeil.value as Vector4).copy(film.veil);
      this.seed = (this.seed + 1) % 97;
      (m.uniforms.uGrain.value as Vector2).set(film.grain, this.seed);
    } else if (gain !== 1) (m.uniforms.uPart.value as Vector4).set(1, 1, 1, 1);
    this.quad.material = m;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.stage, this.lens);
  }

  dispose() {
    this.target.dispose();
    this.sum?.dispose();
    this.quad.geometry.dispose();
    for (const m of [this.plain, this.cinema, this.add]) m.dispose();
  }
}
