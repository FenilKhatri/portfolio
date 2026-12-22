/**
 * GLSL shared by everything on the board, so pins, key and cable sit in one light. Every uniform names
 * its precision: colours do with half, which phones work out twice as fast, places need all of it.
 */
export const lightGLSL = /* glsl */ `
  // index 0 is dusk, index 1 is day
  uniform highp vec3 uSunDir;
  uniform mediump vec3 uSunCol[2];
  uniform mediump vec3 uZenith[2];
  uniform mediump vec3 uHorizon[2];
  uniform mediump vec3 uFloor[2];
  uniform mediump vec3 uFog[2];
  uniform highp vec2 uFogRange;
  uniform mediump float uExposure[2];
  /** the light switch as a wave: xy where it started, z how far it has come, w 1 when day is spreading */
  uniform highp vec4 uDawn;
  /** where the page has text: a box in clip space with soft edges, and how far the board steps back there */
  uniform highp vec4 uQuiet;
  uniform highp vec2 uQuietSoft;
  uniform mediump float uQuietAmount;

  float dayAt(highp vec2 xz) {
    float inside = smoothstep(uDawn.z + 1.0, uDawn.z - 7.0, distance(xz, uDawn.xy));
    return mix(1.0 - uDawn.w, uDawn.w, inside);
  }

  float quietAt(highp vec2 ndc) {
    vec2 in0 = smoothstep(uQuiet.xy - uQuietSoft, uQuiet.xy, ndc);
    vec2 in1 = 1.0 - smoothstep(uQuiet.zw, uQuiet.zw + uQuietSoft, ndc);
    float text = in0.x * in0.y * in1.x * in1.y * uQuietAmount;
    // the board also melts away under the header
    return max(text, smoothstep(0.80, 0.99, ndc.y) * 0.85);
  }

  /** half the board's width and depth, so its edges can melt into the distance */
  uniform highp vec2 uReach;

  float fogAt(highp vec3 world, highp vec3 eye) {
    float f = smoothstep(uFogRange.x, uFogRange.y, distance(eye, world));
    f = f * f * (3.0 - 2.0 * f);
    highp vec2 inset = uReach - abs(world.xz);
    float rim = smoothstep(2.0, 24.0, min(inset.x, inset.y));
    return 1.0 - (1.0 - f) * rim;
  }

  /** what a glossy surface sees when it looks along d */
  vec3 studio(vec3 d, float day) {
    vec3 zenith = mix(uZenith[0], uZenith[1], day);
    vec3 horizon = mix(uHorizon[0], uHorizon[1], day);
    vec3 ground = mix(uFloor[0], uFloor[1], day);
    vec3 c = mix(horizon, zenith, smoothstep(0.0, 0.85, d.y));
    c = mix(ground, c, smoothstep(-0.12, 0.06, d.y));
    // one big soft window, high on the left
    float wx = smoothstep(0.42, 0.16, abs(d.x + 0.46));
    float wy = smoothstep(0.30, 0.10, abs(d.y - 0.66));
    return c + mix(uSunCol[0] * 0.75, uSunCol[1] * 0.35, day) * wx * wy;
  }

  vec3 film(vec3 c, float day) {
    c *= mix(uExposure[0], uExposure[1], day);
    return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  }

  vec3 toScreen(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-4)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
  }
`;
