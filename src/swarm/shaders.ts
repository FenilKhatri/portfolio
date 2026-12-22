/**
 * All places are in px from the top left corner of the canvas. What a picture is to be made of
 * (dots or itself) is decided by `shown`, which the dots and the picture ask in the same way, so
 * there is never a gap between the two.
 */

/** The share of the way from one shape to the next that lies between the first dot leaving and the last one leaving. */
export const SPREAD = 0.56;

const head = `
precision highp float;
precision highp int;
precision highp sampler2D;
`;

const noise = `
uvec3 mixed(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 chance(ivec3 p) { return vec3(mixed(uvec3(p + 65536)) >> 8u) * (2. / 16777215.) - 1.; }
/* three smooth random fields at once, each from -1 to 1 */
vec3 field(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(chance(i), chance(i + ivec3(1, 0, 0)), f.x), mix(chance(i + ivec3(0, 1, 0)), chance(i + ivec3(1, 1, 0)), f.x), f.y),
    mix(mix(chance(i + ivec3(0, 0, 1)), chance(i + ivec3(1, 0, 1)), f.x), mix(chance(i + ivec3(0, 1, 1)), chance(i + ivec3(1, 1, 1)), f.x), f.y), f.z);
}
`;

const seat = `
uniform float uDeep; /* how far the viewer is away */

/* 1 where a picture is whole, 0 where it is made of dots. front: how much of it is finished, from the top.
   hole: where it is open, x, y and radius in widths of the picture. ratio: its height for its width */
float shown(vec2 p, float front, vec3 hole, float ratio) {
  float rough = field(vec3(p * vec2(7., 7. * ratio), 1.)).x;
  float whole = smoothstep(-.03, .03, front * 1.2 - .1 - p.y - rough * .06);
  if (hole.z <= 0.) return whole;
  float d = length((p - hole.xy) * vec2(1., ratio)) + rough * .28 * hole.z;
  return whole * smoothstep(.72 * hole.z, 1.05 * hole.z, d);
}
/* turned about the middle of its box: yaw, pitch. Not turned, everything is exactly where its box says. */
vec3 turned(vec3 q, vec2 turn) {
  q.xy *= (uDeep - q.z) / uDeep;
  float c = cos(turn.x), s = sin(turn.x);
  q = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s);
  c = cos(turn.y); s = sin(turn.y);
  return vec3(q.x, q.y * c - q.z * s, q.z * c + q.y * s);
}
vec3 seen(vec3 q, vec2 middle) { return vec3(middle + q.xy * uDeep / (uDeep - q.z), q.z); }
`;

const light = `
uniform sampler2D uGlowing; /* the light around everything bright */
uniform vec2 uCanvas;
/* film grain, which also hides the steps between dark colours */
float dust(vec2 p) {
  vec3 q = fract(p.xyx * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z) - .5;
}
vec3 glow() { return texture(uGlowing, gl_FragCoord.xy / uCanvas).rgb; }
`;

/* ---------- the swarm ---------- */

export const dotsVertex = `${head}
layout(location = 0) in vec4 aA;
layout(location = 1) in vec4 aALook;
layout(location = 2) in vec4 aB;
layout(location = 3) in vec4 aBLook;
layout(location = 4) in vec4 aSeed;

uniform vec2 uView;
uniform float uTime;
uniform float uCount;
uniform float uOnWay;    /* how far the swarm is from A to B */
uniform float uTurned;   /* 1: the last dot goes first */
uniform float uBurst;    /* 1: they fly apart on their way, 0: they pour from one to the other */
uniform vec3 uThread;    /* where they pour through: x, width, how much they have to */
uniform vec3 uMouse;     /* x, y, strength */
uniform vec3 uPx;        /* canvas px per px, how large a dot is on this sheet, and how large everything is */
uniform float uShineA, uShineB; /* less where the dots stand close */
uniform float uGain;
uniform float uLoose;    /* how lively the free ones are */
uniform float uFill;     /* how much of the ring is there while the page loads */

/* the two shapes: their boxes, turns with depth and kind, state, and the light they stand in */
uniform vec4 uBoxA, uBoxB;
uniform vec4 uTurnA, uTurnB;   /* yaw, pitch, depth, kind: 0 him, .3 other dots in a box, 1 a picture, 2 the stack, 3 the path */
uniform vec4 uShowA, uShowB;   /* front, hole x, y, radius */
uniform vec3 uLightA, uLightB;
uniform vec4 uMoreA, uMoreB;   /* dot size for pictures; share of cold light; spin of the plates; the plate that is lit */
uniform sampler2D uPicA, uPicB;

out vec3 vColour;
out float vSoft;
${noise}
${seat}
vec3 ember(float tone, float rim) {
  float g = pow(tone, 1.9);
  vec3 c = mix(vec3(.50, .035, .02), vec3(1., .17, .045), smoothstep(.02, .35, g));
  c = mix(c, vec3(1., .42, .15), smoothstep(.3, .9, g));
  return mix(c, vec3(1., .55, .22), rim * .9);
}

struct Seat { vec3 at; vec3 colour; float alpha; float size; };

Seat take(vec4 a, vec4 look, vec4 box, vec4 turn, vec4 show, vec3 lit, vec4 more, sampler2D pic) {
  float rim = look.x, loose = look.y;
  float plate = floor(look.z * 255. + .5);
  vec2 middle = box.xy + box.zw * .5;
  Seat s;
  vec3 q;
  float g = pow(a.w, 1.9);
  s.size = 1.5 * (.70 + .70 * aSeed.w * aSeed.w + .35 * g + rim * .45);
  s.alpha = .30 + .62 * g + rim * .75;
  s.colour = ember(a.w, rim);

  if (turn.w > 1.5 && turn.w < 2.5) {
    /* a plate lies flat, seen from above; its corner points at the viewer */
    if (plate < 3.5) {
      float half_ = box.z * .5 * .69;
      float on = 1. - min(1., abs(plate - more.w));
      float yaw = .785 + more.z + turn.x;
      float c = cos(yaw), d = sin(yaw);
      vec2 r = mat2(c, d, -d, c) * a.xy * half_;
      float thick = half_ * .085;
      float tilt = .50 + turn.y;
      q = vec3(r.x, r.y * sin(tilt) - (a.z * thick + on * half_ * .05) * cos(tilt), r.y * cos(tilt) + a.z * thick * sin(tilt));
      middle.y = box.y + (plate + .5) * box.w * .25;
      float lift = mix(1., .42, step(-.5, more.w) * (1. - on)) + on * .35;
      s.alpha = (.05 + .95 * a.w * a.w + rim * .8) * lift;
      s.size = 1.5 * (.72 + .5 * aSeed.w * aSeed.w + .4 * a.w + rim * .4);
      s.colour = mix(ember(min(1., a.w + .15), rim), vec3(1., .86, .70), on * .35 * max(rim, a.w));
    } else {
      q = vec3(a.x * box.z, (a.y - .5) * box.w, a.z * box.z);
      float run = fract(a.y - uTime * .06 * (.5 + aSeed.y));
      s.alpha = loose > .5 ? .22 : .55 + .45 * sin((a.y * 5. - uTime * .7) * 6.283) * uLoose;
      s.size = loose > .5 ? 1.2 + aSeed.w : 1.5;
      if (loose > .5) q.y = (run - .5) * box.w;
    }
    s.at = seen(q, middle);
    return s;
  }

  q = vec3((a.xy - .5) * box.zw, a.z * box.z * turn.z);
  if (turn.w > 2.5) {
    if (plate > .5) {
      /* knots of the path are rings, seen a little from above */
      q.y += q.z * .38;
      s.alpha = .45 + rim * .7;
      s.size = 1.5 * (.8 + rim * .55);
      float beat = .5 + .5 * sin(uTime * 2.4);
      q.xz *= 1. + step(.9, rim) * beat * .10 * uLoose;
      q.y += step(.9, rim) * 0.;
    } else if (loose > .5) {
      float y = fract(a.y + uTime * .018 * (.4 + aSeed.y));
      q.y = (y - .5) * box.w;
      s.alpha = .55 * smoothstep(0., .03, y) * smoothstep(1., .93, y);
    } else {
      s.alpha = .55 + .35 * sin((a.y * 9. - uTime * .55) * 6.283) * uLoose;
      s.size = 1.5;
    }
    s.at = seen(turned(q, turn.xy), middle);
    return s;
  }

  if (loose > .5) {
    /* sparks: they rise, sway and fade, and never stop for long */
    float age = fract(aSeed.x + uTime * (.05 + .07 * aSeed.y));
    vec3 sway = field(vec3(a.xy * 6., uTime * .16 + aSeed.z * 9.));
    q += vec3(sway.x * 20., -age * 46. * (.3 + aSeed.w) + sway.y * 14., sway.z * 40.) * uLoose;
    s.alpha = (.18 + .8 * a.w) * smoothstep(0., .18, age) * smoothstep(1., .45, age) * (turn.w > .5 ? min(1., show.x * 1.5) : 1.);
    s.size = 1.25 + 1.5 * aSeed.w * aSeed.w;
    s.colour = mix(ember(a.w, .4), lit, .72 * step(.5, turn.w));
    s.at = seen(turned(q, turn.xy), middle);
    return s;
  }

  float here = 1. - shown(a.xy, show.x, show.yzw, box.w / box.z);
  if (turn.w > .5) {
    s.colour = textureLod(pic, a.xy, 2.5).rgb;
    s.colour = s.colour * s.colour * 1.05 + s.colour * .1;
    s.size = more.x / uPx.z * (.62 + .22 * aSeed.w);
    s.alpha = here;
  } else {
    /* the photo ends at his arms, he does not */
    s.alpha *= mix(smoothstep(.96, .62, a.y), 1., step(.1, turn.w)) * here;
    /* the scanned head is all in its brightness; warm from one side, cold from the other */
    s.alpha = mix(s.alpha, (.07 + 1.15 * pow(a.w, 1.25) + rim * .5) * smoothstep(1., .72, a.y) * here, more.y);
    float cold = more.y * smoothstep(.35, .75, a.x + a.z * .3 + a.y * .15);
    s.colour = mix(s.colour, mix(vec3(.10, .20, .62), vec3(.50, .72, 1.), g + rim * .6), cold);
  }
  s.at = seen(turned(q, turn.xy), middle);
  return s;
}

void main() {
  float id = float(gl_VertexID) / uCount;
  float order = mix(id, 1. - id, uTurned);
  float t = clamp((uOnWay - (order * .84 + aSeed.x * .16) * ${SPREAD}) / ${1 - SPREAD}, 0., 1.);

  Seat a = take(aA, aALook, uBoxA, uTurnA, uShowA, uLightA, uMoreA, uPicA);
  a.alpha *= uShineA;
  if (uBurst > 0.) {
    vec2 c = aA.xy - .5;
    float round_ = fract(atan(c.x, -c.y) / 6.2831853 + 1.);
    a.alpha *= smoothstep(0., .012, uFill * 1.012 - round_) * (1. + 2.5 * smoothstep(.09, 0., uFill - round_) * step(uFill, .999));
    /* it turns while it waits */
    float turn = uTime * .5 * (1. - uOnWay) * step(.8, aSeed.z);
    a.at.xy = uBoxA.xy + uBoxA.zw * .5 + mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * (a.at.xy - uBoxA.xy - uBoxA.zw * .5);
  }
  vec3 p = a.at;
  vec3 colour = a.colour;
  float alpha = a.alpha;
  float size = a.size;
  float way = 0.;
  if (t > 0.) {
    Seat b = take(aB, aBLook, uBoxB, uTurnB, uShowB, uLightB, uMoreB, uPicB);
    b.alpha *= uShineB;
    float e = clamp((t - .06) / .88, 0., 1.);
    e = e * e * e * (e * (e * 6. - 15.) + 10.);
    way = sin(t * 3.14159265);
    p = mix(a.at, b.at, e);
    /* first to the narrow place, and only then on */
    float pour = smoothstep(0., .3, t) * smoothstep(1., .7, t) * uThread.z * (1. - uBurst);
    p.x = mix(p.x, uThread.x + (aSeed.y - .5) * uThread.y * (.4 + aSeed.w), pour);
    /* neighbours move alike, so they fly as sheets and strands and not as a cloud */
    vec3 near_ = vec3(p.xy / 330., uTime * .07 + aSeed.y * .22 + t * .5);
    vec3 drift = field(near_) + field(near_ * 2.7 + 5.) * .42;
    float wide = min(uView.x * .16, 210.) * (1. - pour * .86);
    p += drift * vec3(wide, wide * .55, 420.) * way;
    if (uBurst > 0.) {
      /* a whirl around the place where the ring was */
      vec2 hub = uBoxA.xy + uBoxA.zw * .5;
      float whirl = way * (.7 + aSeed.y * 1.1);
      vec2 off = mat2(cos(whirl), sin(whirl), -sin(whirl), cos(whirl)) * (p.xy - hub) * (1. + way * (aSeed.w * 1.5 - .25));
      p.xy = mix(p.xy, hub + off, way);
      p.z += way * (aSeed.w - .15) * 800.;
    }
    float mix_ = smoothstep(.3, .85, t);
    vec3 spark = mix(ember(.35 + aSeed.w * .6, .2), mix(uLightB, vec3(1., .82, .62), .25 + aSeed.y * .3), mix_ * .75);
    colour = mix(mix(a.colour, b.colour, mix_), spark, way * .85);
    float lit = .34 + .7 * aSeed.w * aSeed.w;
    alpha = mix(mix(a.alpha, lit, smoothstep(0., .1, t)), b.alpha, smoothstep(.9, 1., t));
    size = mix(mix(a.size, b.size, e), 1.35 + 1.1 * aSeed.w * aSeed.w, way);
    size *= clamp(1. + p.z / 1100., .55, 2.4);
  }

  /* the pointer pushes the free ones aside; those that sit in their place only glow and tremble */
  vec2 d = p.xy - uMouse.xy;
  float push = exp(-dot(d, d) / 9000.) * uMouse.z;
  float seated = (1. - way) * step(aALook.y, .5) * step(uBurst, .5);
  vec3 shake = push > .02 ? field(vec3(aSeed.xy * 40., uTime * 1.6)) : vec3(0.);
  p.xy += d / (length(d) + 8.) * push * mix(34. * (.5 + aSeed.w), 5., seated) + shake.xy * push * 3.5 * seated;
  size *= 1. + push * .45;
  /* where he is dark they glow, where he is bright they already do */
  float dim = clamp(1. - aA.w * 1.7, 0., 1.) * seated * step(uTurnA.w, .1);
  colour += vec3(.55, .16, .05) * push * dim;
  alpha += push * .28 * dim * step(.01, a.alpha);

  /* a few are far out of focus, right in front of the viewer */
  float blur = step(.988, aSeed.z) * max(way, max(aALook.y, 0.) * .5);
  size *= 1. + blur * 6.;
  alpha *= 1. - blur * .86;

  vColour = colour * alpha * uGain;
  vSoft = blur;
  gl_PointSize = max(1., size * uPx.y * uPx.z);
  gl_Position = alpha < .004 ? vec4(2., 2., 2., 1.) : vec4(p.xy / uView * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;

export const dotsFragment = `${head}
in vec3 vColour;
in float vSoft;
out vec4 o;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  o = vec4(vColour * smoothstep(1., mix(.42, .0, vSoft), d), 0.);
}`;

/* ---------- everything flat ---------- */

/** The whole canvas. */
export const sheetVertex = `${head}
out vec2 v;
void main() {
  v = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(v * 2. - 1., 0., 1.);
}`;

/** One box, turned if it has to be. `v` runs from 0 to 1 across it, and further down if `uMore` says so. */
export const boxVertex = `${head}
uniform vec2 uView;
uniform vec4 uBox;
uniform vec2 uTurn;
uniform float uMore;
uniform float uBehind; /* how far behind the middle of the shape it stands, in px */
out vec2 v;
${noise}
${seat}
void main() {
  v = vec2(gl_VertexID & 1, float(gl_VertexID >> 1) * uMore);
  vec3 q = turned(vec3((v - .5) * uBox.zw, -uBehind), uTurn);
  float w = (uDeep - q.z) / uDeep;
  vec2 p = uBox.xy + uBox.zw * .5 + q.xy / w;
  gl_Position = vec4((p / uView * vec2(2., -2.) + vec2(-1., 1.)) * w, 0., w);
}`;

/** The hall: light falling in from above, mist on the ground, and the glow of whatever stands there. Drawn small, it has no detail. */
export const hallFragment = `${head}
in vec2 v;
out vec4 o;
uniform vec2 uView;
uniform vec2 uPad;       /* where the screen begins on the canvas, and its height */
uniform float uTime;
uniform vec3 uBeam;
uniform vec4 uGlow;      /* x, y, radius, strength */
uniform vec3 uGlowColour;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y);
}
float cloud(vec2 p) { return soft(p) * .5 + soft(p * 2.1 + 3.) * .25 + soft(p * 4.3 + 7.) * .125; }
void main() {
  vec2 p = vec2(v.x, ((1. - v.y) * uView.y - uPad.x) / uPad.y);
  float asp = uView.x / uPad.y;
  vec2 q = (p - .5) * vec2(asp, 1.);
  vec3 c = vec3(.012, .014, .027);
  /* the beam and the strands of light in it */
  vec2 from = (p - vec2(.60, -.12)) * vec2(asp, 1.);
  float way = atan(from.x, from.y);
  float strands = .62 + .55 * soft(vec2(way * 9. + 3., uTime * .05)) * soft(vec2(way * 23., uTime * .03 + 9.)) * 2.;
  float beam = exp(-pow((way + .16) * 1.55, 2.)) * exp(-length(from) * 1.35);
  c += uBeam * (exp(-pow(length(from * vec2(.62, 1.35)), 2.) * 2.6) * .72 + beam * strands * .95);
  /* mist */
  float mist = cloud(p * vec2(asp * 1.6, 2.2) + vec2(uTime * .012, 2.));
  c += (vec3(.105, .112, .128) + uBeam * .25) * smoothstep(.45, 1.25, p.y + (.5 - p.x) * .22) * (.3 + mist * .95) * .72;
  /* the glow */
  vec2 g = (vec2(v.x, 1. - v.y) * uView - uGlow.xy) / uGlow.z;
  c += uGlowColour * exp(-dot(g, g) * 1.6) * uGlow.w;
  c *= 1. - .42 * pow(length(q) * .72, 3.);
  o = vec4(max(c, 0.), 1.);
}`;

/** The light around everything bright, near and far, alone or with the hall behind it. Together it is one picture to look up instead of three. */
export const gatherFragment = `${head}
in vec2 v;
out vec4 o;
uniform sampler2D uHall, uNear, uFar;
uniform float uWith; /* 1: with the hall */
void main() { o = vec4(texture(uHall, v).rgb * uWith + texture(uNear, v).rgb * .8 + texture(uFar, v).rgb * .62, 1.); }`;

/** The hall in full size. */
export const backFragment = `${head}
in vec2 v;
out vec4 o;
${light}
void main() { o = vec4(glow() + dust(gl_FragCoord.xy) * .022, 1.); }`;

/** A giant word: solid at the top, gone at the bottom. */
export const wordFragment = `${head}
in vec2 v;
out vec4 o;
uniform sampler2D uInk;
uniform vec4 uBox;
uniform vec4 uGlow;
uniform vec3 uTop, uFoot;   /* its colours */
uniform float uThere;       /* 0 before it is there, 1 when it is */
uniform float uWarm;
${light}
void main() {
  float a = texture(uInk, v).r;
  vec2 g = (uBox.xy + v * uBox.zw - uGlow.xy) / uGlow.z;
  vec3 c = mix(uTop, uFoot, smoothstep(0., 1., v.y)) + vec3(1., .30, .10) * exp(-dot(g, g) * 1.5) * uWarm;
  float there = smoothstep(0., 1., uThere * 2.2 - v.y * 1.2);
  a *= mix(1., mix(.56, .24, smoothstep(.9, 1., v.y)), smoothstep(.36, .92, v.y)) * there;
  o = vec4((c + glow() * .5) * a, a);
}`;

/** He himself. The red light on him is already in the photo, see scripts/portrait.py. */
export const photoFragment = `${head}
in vec2 v;
out vec4 o;
uniform sampler2D uPic;
uniform vec4 uShow;
uniform vec4 uBox;
uniform float uRest;    /* 1: nothing is open and the photo is whole */
uniform float uDim;
${noise}
${seat}
${light}
void main() {
  vec4 c = texture(uPic, v, -.6);
  if (c.a < .003) discard;
  /* behind the dots he is only a dark shape */
  if (uRest < .5) c.rgb = mix(vec3(.034, .014, .016) * c.a, c.rgb, shown(v, uShow.x, uShow.yzw, uBox.w / uBox.z));
  o = vec4(c.rgb + (glow() + dust(gl_FragCoord.xy) * .045 * step(v.y, .8)) * c.a, c.a) * uDim;
}`;

/** A project on its screen, and its reflection on the ground. */
export const screenFragment = `${head}
in vec2 v;
out vec4 o;
uniform sampler2D uPic;
uniform vec4 uShow;
uniform vec4 uBox;
uniform vec3 uLight;
uniform float uAwake;   /* 1: the pointer is on it */
uniform float uRest;
uniform float uOnly;    /* above 0: only its light is wanted, for the glow around it */
${noise}
${seat}
${light}
void main() {
  bool ground = v.y > 1.;
  vec2 p = ground ? vec2(v.x, 2.016 - v.y) : v;
  if (ground && v.y < 1.016) discard;
  /* round corners */
  float r = 10.;
  vec2 q = abs(p - .5) * uBox.zw - uBox.zw * .5 + r;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
  float a = clamp(.5 - d / max(fwidth(d), 1e-4), 0., 1.);
  if (ground) a = smoothstep(0., .05, p.x) * smoothstep(1., .95, p.x);
  float w = 1.;
  if (uRest < .5) w = shown(p, uShow.x, uShow.yzw, uBox.w / uBox.z);
  if (uOnly > 0.) {
    vec3 c = textureLod(uPic, p, 5.).rgb;
    o = vec4(ground ? vec3(0.) : c * c * uOnly * a * w, 0.);
    return;
  }
  vec3 c = ground ? textureLod(uPic, p, 4.).rgb : texture(uPic, p, -.7).rgb;
  /* a bright page in a dark hall */
  float fall = 1. - .34 * pow(length((p - vec2(.5, .42)) * vec2(1., .85)), 1.5);
  c = pow(c, vec3(1.05)) * fall * mix(.90, 1., uAwake);
  c += (uLight * .5 + .5) * smoothstep(-2.2, -.4, d) * .28 * smoothstep(.9, .0, p.y);
  if (ground) a *= pow(max(0., 1. - (v.y - 1.016) / .2), 2.) * .13;
  a *= w;
  o = vec4((c + dust(gl_FragCoord.xy) * .012) * a, a);
}`;

/* ---------- the light around everything bright ---------- */

export const blurFragment = `${head}
in vec2 v;
out vec4 o;
uniform sampler2D uFrom;
uniform vec2 uStep;
void main() {
  vec3 c = texture(uFrom, v).rgb * .227;
  c += (texture(uFrom, v + uStep * 1.3846).rgb + texture(uFrom, v - uStep * 1.3846).rgb) * .3162;
  c += (texture(uFrom, v + uStep * 3.2308).rgb + texture(uFrom, v - uStep * 3.2308).rgb) * .0703;
  o = vec4(c, 1.);
}`;
