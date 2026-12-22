import { BufferAttribute, BufferGeometry, DataTexture, FloatType, GLSL3, Group, Mesh, NearestFilter, RawShaderMaterial, RGBAFormat, Vector2 } from "three";
import type { IUniform, Vector3 } from "three";
import type { Board } from "./board.ts";
import { clamp } from "./noise.ts";
import { MIDDLE, POINTS, RADIUS } from "./routes.ts";
import type { Route } from "./routes.ts";
import { lightGLSL } from "./shading.ts";

const vertex = /* glsl */ `
  precision highp float;
  precision highp int;
  in vec2 aRing;                // along and around, 0 to 1
  uniform mat4 projectionMatrix;
  uniform mat4 viewMatrix;
  uniform highp sampler2D uLine;
  uniform vec2 uCoil;           // where it is coiled, in points
  out vec3 vWorld;
  out vec3 vNormal;
  out vec3 vAlong;              // points from the key, position in the weave along and around

  const float LAST = float(POINTS - 1);
  vec4 at(float i) { return texelFetch(uLine, ivec2(int(clamp(i, 0.0, LAST)), 0), 0); }

  void main() {
    #ifdef TURNS
      float s = mix(uCoil.x, uCoil.y, aRing.x);
    #else
      float s = aRing.x * LAST;
    #endif
    float i = floor(min(s, LAST - 1.0));
    float t = s - i;
    vec4 a = at(i - 1.0), b = at(i), c = at(i + 1.0), d = at(i + 2.0);
    vec4 p = 0.5 * (2.0 * b + (c - a) * t + (2.0 * a - 5.0 * b + 4.0 * c - d) * t * t + (3.0 * b - a - 3.0 * c + d) * t * t * t);
    vec3 way = 0.5 * ((c - a) + 2.0 * (2.0 * a - 5.0 * b + 4.0 * c - d) * t + 3.0 * (3.0 * b - a - 3.0 * c + d) * t * t).xyz;
    float pace = length(way);
    vec3 T = way / max(pace, 1e-4);
    vec3 side = normalize(vec3(-way.z, 0.0, way.x) + vec3(1e-4, 0.0, 0.0));
    vec3 up = cross(side, T);
    float round = aRing.y * 6.2831853;
    // where one half is missing nothing is drawn between it and the key
    float thick = max(p.w, 0.0) * step(0.02, min(b.w, c.w));
    vec3 centre = p.xyz;
    float radius = float(RADIUS);
    #ifdef TURNS
      // the coil: the same cable, thinner, wound round its own line
      float ends = smoothstep(0.0, 0.07, aRing.x) * smoothstep(1.0, 0.93, aRing.x);
      float turn = aRing.x * float(TURNS) * 6.2831853;
      float wide = float(COIL_RADIUS) * ends;
      vec3 outward = cos(turn) * side + sin(turn) * up;
      vec3 ahead = -sin(turn) * side + cos(turn) * up;
      centre += outward * wide + up * wide;
      T = normalize(way * (uCoil.y - uCoil.x) + ahead * wide * float(TURNS) * 6.2831853);
      side = outward;
      up = cross(T, side);
      radius = mix(radius, radius * 0.66, ends);
    #else
      thick *= 1.0 - step(uCoil.x + 0.12, s) * step(s, uCoil.y - 0.12);
    #endif
    vec3 N = cos(round) * side + sin(round) * up;
    vWorld = centre + N * radius * thick;
    vNormal = N;
    vAlong = vec3(s - float(MIDDLE), s, aRing.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    if (thick < 0.01) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  precision highp float;
  in vec3 vWorld;
  in vec3 vNormal;
  in vec3 vAlong;
  uniform vec3 cameraPosition;
  uniform mat4 viewMatrix;
  uniform vec2 uScreen;         // size of the drawing in pixels
  uniform mediump vec3 uCord[2];        // the cable unlit, at dusk and by day
  uniform mediump vec3 uCurrent[2];     // and with light in it
  uniform float uFront;         // how far the light has come, in points from the key
  uniform vec2 uBeat;           // time, and how lively it runs
  uniform vec2 uPulse;          // a push of light leaving the key both ways: how far, how strong
  out vec4 outColor;
  ${lightGLSL}
  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorld);
    float day = dayAt(vWorld.xz);
    float lit = smoothstep(uFront + 0.5, uFront - 0.5, vAlong.x);
    float head = exp(-abs(vAlong.x - uFront + 0.4) * 0.55);
    // small charges run along behind it
    float charge = fract(vAlong.x / 9.0 - uBeat.x * 0.75);
    head += uBeat.y * 0.55 * smoothstep(0.72, 0.97, charge) * smoothstep(1.0, 0.97, charge);

    head += uPulse.y * exp(-abs(abs(vAlong.x) - uPulse.x) * 0.32);

    // a fine weave, as long as it is wide enough to see
    vec2 thread = vec2(vAlong.y * 7.0, vAlong.z * 8.0);
    float close = 1.0 - smoothstep(0.25, 0.7, fwidth(thread.x) + fwidth(thread.y));
    float weave = 0.5 + 0.5 * sin((thread.x + thread.y) * 6.2831853) * sin((thread.x - thread.y) * 6.2831853);
    vec3 cord = mix(uCord[0], uCord[1], day) * mix(1.0, 0.72 + 0.5 * weave, close);

    vec3 ambient = mix(mix(mix(uFloor[0], uFloor[1], day), mix(uHorizon[0], uHorizon[1], day), 0.5 + 0.5 * N.y), mix(uZenith[0], uZenith[1], day), max(N.y, 0.0) * 0.5);
    float sun = max((dot(N, uSunDir) + 0.2) / 1.2, 0.0);
    float under = mix(0.35, 1.0, smoothstep(-0.8, 0.5, N.y));
    vec3 col = cord * (ambient * 2.0 + mix(uSunCol[0], uSunCol[1], day) * sun) * under;
    float graze = 1.0 - max(dot(N, V), 0.0);
    col += studio(reflect(-V, N), day) * (0.05 + 0.6 * graze * graze * graze) * under;

    // light fills the core and thins out toward the skin
    float core = pow(max(dot(N, V), 0.0), 0.7);
    vec3 current = mix(uCurrent[0], uCurrent[1], day);
    vec3 glow = current * mix(0.34 + 0.95 * core, 0.30 + 0.42 * core, day) * mix(1.0, 0.85 + 0.25 * weave, close);
    glow += current * head * mix(1.5, 0.35, day) * (0.4 + core);
    col = mix(col, col * mix(0.25, 0.4, day) + glow, max(lit, head * 0.5 * step(-0.99, uFront / float(MIDDLE))));

    vec4 clip = vec4(gl_FragCoord.xy / uScreen * 2.0 - 1.0, 0.0, 1.0);
    // it keeps well clear of text: gone where the board is only dimmed
    float fog = 1.0 - (1.0 - fogAt(vWorld, cameraPosition)) * (1.0 - min(quietAt(clip.xy) * 1.25, 1.0));
    outColor = vec4(toScreen(mix(film(col, day), mix(uFog[0], uFog[1], day), fog)), 1.0);
  }
`;

/** A tube's skin as numbers from 0 to 1, along and around; the shader bends it into place. */
function skin(along: number, around: number) {
  const ring = new Float32Array((along + 1) * (around + 1) * 2);
  for (let i = 0; i <= along; i++) for (let k = 0; k <= around; k++) ring.set([i / along, k / around], (i * (around + 1) + k) * 2);
  const index: number[] = [];
  for (let i = 0; i < along; i++) {
    for (let k = 0; k < around; k++) {
      const a = i * (around + 1) + k;
      const b = a + around + 1;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(ring.length * 1.5), 3)); // three wants one; the shader doesn't
  g.setAttribute("aRing", new BufferAttribute(ring, 2));
  g.setIndex(index);
  return g;
}

const TURNS = 9;
const COIL_RADIUS = 0.95;

/**
 * The cable between the keys. Its points are pulled to their places by springs, those near the key
 * first, so when the key hops the cable whips after it and settles into the next groove. Waves on the
 * board lift it, and light runs along it as far as the visitor has come.
 */
export class Cable {
  readonly group = new Group();
  /** how far along the light is, -1 to 1; see Route */
  front = -1;
  private route: Route | null = null;
  private before: Float32Array;
  /** x, y, z and thickness of each point, as drawn */
  private readonly now = new Float32Array(POINTS * 4);
  private readonly speed = new Float32Array(POINTS * 4);
  private readonly line: DataTexture;
  private readonly uniforms: Record<string, IUniform>;
  private readonly meshes: Mesh<BufferGeometry, RawShaderMaterial>[];
  /** seconds since it was laid anew */
  private since = 9;
  private pull = 0;
  private busy = true;
  private clock = 0;

  constructor(shared: Record<string, IUniform>, colours: { cord: IUniform; current: IUniform }, fine: boolean) {
    this.before = this.now;
    this.line = new DataTexture(this.now, POINTS, 1, RGBAFormat, FloatType);
    this.line.minFilter = this.line.magFilter = NearestFilter;
    this.uniforms = {
      ...shared,
      uLine: { value: this.line },
      uCoil: { value: new Vector2() },
      uScreen: { value: new Vector2(1, 1) },
      uCord: colours.cord,
      uCurrent: colours.current,
      uFront: { value: -MIDDLE },
      uBeat: { value: new Vector2() },
      uPulse: { value: new Vector2() },
    };
    const make = (geometry: BufferGeometry, more: Record<string, string>) => {
      const material = new RawShaderMaterial({
        glslVersion: GLSL3,
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: this.uniforms,
        defines: { POINTS: String(POINTS), MIDDLE: MIDDLE.toFixed(1), RADIUS: RADIUS.toFixed(3), ...more },
      });
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 0;
      this.group.add(mesh);
      return mesh;
    };
    this.meshes = [make(skin((POINTS - 1) * (fine ? 4 : 3), fine ? 10 : 7), {}), make(skin(TURNS * (fine ? 18 : 13), fine ? 8 : 6), { TURNS: TURNS.toFixed(1), COIL_RADIUS: COIL_RADIUS.toFixed(3) })];
  }

  /** Nothing about it changes any more. */
  get resting() {
    return !this.busy;
  }

  /** Gives it a new way to lie. */
  lay(route: Route, instant: boolean) {
    if (instant || !this.route) {
      this.now.set(route.points);
      this.speed.fill(0);
      this.since = 9;
      this.before = route.points;
      this.pull = 0;
      (this.uniforms.uCoil.value as Vector2).set(...route.coil);
    } else {
      this.before = this.route.points;
      this.since = 0;
    }
    this.route = route;
    this.busy = true;
    this.line.needsUpdate = true;
  }

  /**
   * `end` is where it is tied to the key, `down` the way out of the key's hollow, `flying` whether the
   * key is in the air, `goal` how far the light should be. `life` from 0 to 1 says how much runs along
   * it on its own.
   */
  update(dt: number, end: Vector3, down: Vector3, flying: boolean, goal: number, life: number, board: Board, quick: boolean) {
    const { route, now, speed, before } = this;
    if (!route) return;
    this.runLight(dt, goal, board, quick);
    this.clock += dt * life;
    (this.uniforms.uBeat.value as Vector2).set(this.clock, life);

    const pulse = this.uniforms.uPulse.value as Vector2;
    if (pulse.y > 0) {
      pulse.x += dt * 62;
      pulse.y = pulse.x < MIDDLE ? 1.4 * (1 - pulse.x / MIDDLE) : 0;
    }

    this.since += dt;
    this.pull += ((flying ? 1 : 0) - this.pull) * (1 - Math.exp(-dt * (flying ? 14 : 9)));
    const coil = this.uniforms.uCoil.value as Vector2;
    const ease = 1 - Math.exp(-dt * 7);
    coil.x += (route.coil[0] - coil.x) * ease;
    coil.y += (route.coil[1] - coil.y) * ease;

    const base = MIDDLE * 4;
    const { points } = route;
    const tie = [end.x, end.y, end.z];
    const out = [down.x, down.y, down.z];
    const off = tie.map((v, k) => v - points[base + k]);
    const offBefore = tie.map((v, k) => v - before[base + k]);
    const reach = 5 + 13 * this.pull;
    let fastest = 0;
    const left = [0, 0, 0];
    for (let i = 0; i < POINTS; i++) {
      const o = i * 4;
      const away = Math.abs(i - MIDDLE);
      const to = this.since > (away / MIDDLE) * 0.34 ? points : before;
      const w = away < reach ? (1 - away / reach) ** 2 * (3 - 2 * (1 - away / reach)) : 0;
      const tied = away < 0.5 ? 1 : w;
      // in the air it leaves the hollow straight, so a tumbling key never catches it
      const hold = away < 5 ? this.pull * Math.min(1, (5 - away) / 4) : 0;
      let far = 0;
      for (let k = 0; k < 3; k++) {
        let want = to[o + k] + (to === points ? off : offBefore)[k] * tied;
        if (hold > 0) want += (tie[k] + out[k] * away * 1.6 - want) * hold;
        const gap = want - now[o + k];
        // a long way to go: it lifts off the board
        if (k !== 1) far += Math.abs(gap);
        if (away < 0.5) {
          speed[o + k] = 0;
          now[o + k] = want;
          continue;
        }
        speed[o + k] += (92 * gap - 15.5 * speed[o + k]) * dt;
        now[o + k] += speed[o + k] * dt;
        if (hold > 0) now[o + k] += (want - now[o + k]) * hold;
        left[k] = Math.abs(gap);
      }
      if (far > 1.5) speed[o + 1] += Math.min(far * 9, 90) * dt;
      now[o + 3] += (to[o + 3] - now[o + 3]) * (1 - Math.exp(-dt * 8));
      // it rides on the pins, except where it hangs under the key
      if (away > 4) {
        const floor = board.at(now[o], now[o + 2]) + RADIUS * 0.72;
        if (now[o + 1] < floor) {
          now[o + 1] = floor;
          if (speed[o + 1] < 0) speed[o + 1] = 0;
          left[1] = 0; // lying on the pins it has arrived, even if the groove would go deeper
        }
      }
      if (away < 0.5) continue;
      for (let k = 0; k < 3; k++) fastest = Math.max(fastest, Math.abs(speed[o + k]) + left[k] * 6);
    }
    this.busy = fastest > 0.012 || this.since < 0.4 || Math.abs(goal - this.front) > 1e-3 || pulse.y > 0 || life > 0;
    if (fastest > 0.004) this.line.needsUpdate = true;
  }

  /** Moves the light toward where it should be. Pins it passes light up. */
  private runLight(dt: number, goal: number, board: Board, quick: boolean) {
    const was = this.front;
    const step = clamp((goal - was) * (1 - Math.exp(-dt * 9)), -dt * 3.4, dt * 3.4);
    this.front = Math.abs(goal - was) < 0.002 || quick ? goal : was + step;
    this.uniforms.uFront.value = this.front * MIDDLE;
    if (quick || this.front <= was) return;
    const { now } = this;
    for (let i = Math.ceil(MIDDLE + was * MIDDLE); i <= MIDDLE + this.front * MIDDLE; i++) {
      if (Math.abs(i - MIDDLE) < 4 || i < 0 || i >= POINTS) continue;
      const [x, z] = [now[i * 4], now[i * 4 + 2]];
      for (const [dx, dz] of [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]]) board.light(x + dx, z + dz, dx || dz ? 0.5 : 1.1);
    }
  }

  /** The key has been pressed: light shoots out of it. */
  pulse() {
    (this.uniforms.uPulse.value as Vector2).set(2, 1.4);
    this.busy = true;
  }

  /** Puts the light somewhere without running there. */
  set(front: number) {
    this.front = front;
    this.uniforms.uFront.value = front * MIDDLE;
    this.busy = true;
  }

  screen(width: number, height: number) {
    (this.uniforms.uScreen.value as Vector2).set(width, height);
  }

  dispose() {
    this.line.dispose();
    for (const m of this.meshes) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
}
