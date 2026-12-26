// What's on the other side (Dec 26; Aaron: "a crawling mass of worms that don't take structure until they encounter the forms of
// our world"), for the Unlit Room (unlitFilm.js): the hole in the dark that it's seen through, and the worms.
//
//  - The hole's the ring's own (portalFx.js) with no ring round it: its swirl comes up, thins, and there they are. It's got no edge
//    to it but where it stops: whatever's past it is only drawn where a line from the camera goes through it (HOLE below), so what
//    comes out of it needs nothing done to it.
//  - A worm's a path through the mass and a place on it: its body goes where its head's been. Fourteen points each, worked out here
//    from the film's clock (so any moment can be run to), and bent into a tube on the graphics chip: one draw, however many.
//  - To take a shape, its points leave the path for a line on the thing's own bones (`SHAPES`), its head first.
//
// The film's own frame: x right, y up from the floor, z toward the camera.

import * as THREE from 'three';

export const WORMS = 240;
export const POINTS = 14;
export const HOLE_Z = -1.15; // the plane it's in
export const HOLE_X = 1.45;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => {
  const k = clamp((t - a) / Math.max(1e-6, b - a));
  return k * k * (3 - 2 * k);
};
const some = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const TAU = Math.PI * 2;

// ---- the hole -------------------------------------------------------------------------------------------------------------------------
// uHole: its middle and half its width and height; uSquare: 2 round .. 7 a doorway.
export const HOLE = `
  float holeAt( vec2 p ) {
    vec2 q = ( p - uHole.xy ) / max( uHole.zw, vec2( 0.001 ) ); float a = atan( q.y, q.x );
    float d = pow( pow( abs( q.x ), uSquare ) + pow( abs( q.y ), uSquare ), 1.0 / uSquare );
    return d * ( 1.0 + 0.012 * sin( a * 3.0 + uT * 1.3 ) + 0.006 * sin( a * 7.0 - uT * 2.1 ) );
  }
  bool notThere( vec3 p ) { // past the hole's plane, and not seen through it
    if ( p.z > ${HOLE_Z.toFixed(3)} ) return false;
    return holeAt( mix( uEye, p, ( ${HOLE_Z.toFixed(3)} - uEye.z ) / ( p.z - uEye.z ) ).xy ) > 1.0;
  }`;

// ---- the shapes -----------------------------------------------------------------------------------------------------------------------
// Each gives worm j's line on it: put(q, out, t), q 0 at its tail .. 1 at its head, in the thing's own frame.
function wind(a, b, rad, from, to, turns, phase) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l = Math.hypot(...d);
  const n = d.map((v) => v / l);
  const u = Math.abs(n[1]) > 0.8 ? [n[1], -n[0], 0] : [-n[1], n[0], 0];
  const m = Math.hypot(...u);
  for (let i = 0; i < 3; i++) u[i] /= m;
  const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  return (q, out) => {
    const k = lerp(from, to, q);
    const g = phase + turns * TAU * q;
    const c = Math.cos(g) * rad;
    const s = Math.sin(g) * rad;
    for (let i = 0; i < 3; i++) out[i] = a[i] + d[i] * k + u[i] * c + w[i] * s;
  };
}
// Along a run of points.
const along = (p) => (q, out) => {
  const x = q * (p.length - 1);
  const i = Math.min(p.length - 2, Math.floor(x));
  for (let k = 0; k < 3; k++) out[k] = lerp(p[i][k], p[i + 1][k], x - i);
};
const span = (j) => [some(j, 21) * 0.34, 0.66 + some(j, 22) * 0.34];

// The stick woman: her middle, her arms, her legs.
function witch(j) {
  const [a, b] = span(j);
  const turn = 0.7 + some(j, 23) * 0.9;
  const at = some(j, 24) * TAU;
  if (j < 16) return wind([0, -0.04, 0], [0, 0.27, 0], 0.024, a, b, turn, at);
  const s = j % 2 ? 1 : -1;
  if (j < 34) return wind([-s * 0.02, 0.15, 0], [s * (0.18 + 0.04 * some(j, 25)), 0.15 + 0.05 * some(j, 26), 0], 0.012, a, b, turn, at);
  return wind([s * 0.006, 0.02, 0], [s * (0.08 + 0.025 * some(j, 25)), -0.29, 0], 0.013, a, b, turn, at);
}
// The moth: its body, and its wings out of their own veins and edges. They beat as it does.
const EDGE = [[0, 0.030], [0.045, 0.072], [0.100, 0.098], [0.150, 0.100], [0.158, 0.086], [0.140, 0.040], [0.118, 0.004], [0.104, -0.020], [0.108, -0.055], [0.086, -0.088], [0.050, -0.096], [0.016, -0.070], [0, -0.030]];
function moth(j) {
  if (j < 10) return wind([0, -0.085, 0], [0, 0.050, 0], 0.009, ...span(j), 1.2, some(j, 24) * TAU);
  const s = j % 2 ? 1 : -1;
  const i = Math.floor((j - 10) / 2) % (EDGE.length - 2);
  const flat = j < 34 ? along([EDGE[i], EDGE[i + 1], EDGE[i + 2]].map(([x, y]) => [x, y, 0])) : along([[0.004, 0, 0], [EDGE[i + 1][0] * 0.55, EDGE[i + 1][1] * 0.42 + 0.004, 0], [EDGE[i + 1][0] * 0.94, EDGE[i + 1][1] * 0.94, 0]]);
  return (q, out, t) => {
    flat(q, out);
    const b = beatAt(t);
    const x = out[0];
    out[0] = s * (0.010 + x * Math.cos(b));
    out[1] += 0.006;
    out[2] = x * Math.sin(b) + 0.003;
  };
}
export const beatAt = (t) => 0.30 + 0.62 * (0.5 + 0.5 * Math.sin(t * 7.5));
// The hat: rings.
function hat(j) {
  const brim = j < 24;
  const from = some(j, 24) * TAU;
  const k = brim ? some(j, 25) : some(j, 25) * 0.98;
  const r = brim ? 0.086 + 0.050 * k : 0.083 * (k < 0.75 ? 1 - 0.13 * k : Math.cos((k - 0.75) * 5.4) * 0.90);
  return (q, out) => {
    const a = from + q * 3.4;
    out[0] = Math.sin(a) * r * 0.92;
    out[2] = Math.cos(a) * r * 1.10;
    out[1] = brim ? 0.048 * k * k * Math.abs(Math.sin(a)) ** 2.2 : 0.112 * k;
  };
}
// Somebody, in the coat (its collar's y 0): a head, a neck, hands out of the cuffs, legs under the hem to the floor.
export const HEAD = [0, 0.150, 0.006];
const SOLE = -1.485;
function body(j) {
  if (j < 50) {
    const lat = lerp(-1.25, 1.35, some(j, 25));
    const up = (some(j, 26) - 0.5) * 3.4;
    const from = some(j, 24) * TAU;
    return (q, out, t) => {
      const a = from + q * 2.7 + 0.10 * Math.sin(t * 0.9 + j);
      const b = clamp(lat + up * (q - 0.5) + 0.10 * Math.sin(q * 9 + t * 1.6 + j), -1.5, 1.5);
      out[0] = HEAD[0] + 0.074 * Math.cos(b) * Math.sin(a);
      out[1] = HEAD[1] + 0.108 * Math.sin(b);
      out[2] = HEAD[2] + 0.088 * Math.cos(b) * Math.cos(a);
    };
  }
  if (j < 60) return wind([0, -0.09, -0.004], [0, 0.085, 0], 0.040, ...span(j), 0.8, some(j, 24) * TAU);
  const s = j % 2 ? 1 : -1;
  if (j < 90) {
    // Hands: what comes out of a cuff, and doesn't keep still.
    const n = Math.floor((j - 60) / 2);
    const x = ((n % 5) - 2) * 0.011;
    const z = (Math.floor(n / 5) - 1) * 0.013;
    const long = 0.13 + 0.05 * some(j, 25);
    return (q, out, t) => {
      const free = Math.max(0, q - 0.4) / 0.6;
      out[0] = s * 0.248 + x * (1 + 0.7 * free) + 0.014 * free * Math.sin(t * 2.1 + j * 1.7 + q * 4);
      out[1] = -0.66 - long * q;
      out[2] = 0.125 + z * (1 + 0.5 * free) + 0.018 * free * Math.sin(t * 1.7 + j * 2.3 + q * 3);
    };
  }
  const [a, b] = [some(j, 21) * 0.4, 0.75 + some(j, 22) * 0.25];
  const leg = wind([s * 0.085, -0.92, 0], [s * 0.095, SOLE, 0], 0.040, a, b, 0.8, some(j, 24) * TAU);
  const out0 = some(j, 27) * TAU;
  return (q, out) => {
    leg(q, out);
    const foot = b > 0.86 ? Math.max(0, q - 0.86) / 0.14 : 0; // (it ends on the floor, and goes on along it)
    out[0] += Math.sin(out0) * 0.05 * foot;
    out[2] += (0.6 + 0.4 * Math.cos(out0)) * 0.09 * foot;
  };
}
// Where one goes in: it's not seen again till it's out of the collar, or a cuff. (The legs are only what's under the hem.)
const inside = (j) => (j < 60 ? [0, -0.05, 0] : j < 90 ? [(j % 2 ? 1 : -1) * 0.248, -0.63, 0.10] : null);
// How many of them it takes, how thick they are in it, and which worm's its first.
export const SHAPES = { witch: { n: 58, thick: 0.0085, first: 0, make: witch }, moth: { n: 56, thick: 0.0058, first: 58, make: moth }, hat: { n: 44, thick: 0.0105, first: 114, make: hat }, body: { n: 124, thick: 0.0155, first: 20, make: body, inside } };

// ---- the worms ------------------------------------------------------------------------------------------------------------------------
const LUCK = 20;
const RINGS = 26;
const SIDES = 6; // (only the half of it that faces us)

const VERT = `
  attribute vec3 how; uniform highp sampler2D uPoints; uniform vec3 uEye; varying vec3 vN; varying vec3 vP; varying vec2 vOn; varying vec3 vHow;
  const float LAST = ${(POINTS - 1).toFixed(1)};
  vec4 pt( float i ) { return texelFetch( uPoints, ivec2( int( clamp( i, 0.0, LAST ) ), gl_InstanceID ), 0 ); }
  vec4 on( float s ) {
    float x = s * LAST; float i = min( floor( x ), LAST - 1.0 ); float f = x - i;
    vec4 a = pt( i - 1.0 ), b = pt( i ), c = pt( i + 1.0 ), d = pt( i + 2.0 );
    return 0.5 * ( 2.0 * b + ( c - a ) * f + ( 2.0 * a - 5.0 * b + 4.0 * c - d ) * f * f + ( 3.0 * b - a - 3.0 * c + d ) * f * f * f );
  }
  void main() {
    float s = position.y; vec4 here = on( s ); vec3 way = on( min( 1.0, s + 0.012 ) ).xyz - on( max( 0.0, s - 0.012 ) ).xyz; way /= max( 0.00001, length( way ) );
    vec3 toEye = normalize( uEye - here.xyz ); vec3 side = cross( way, toEye ); side /= max( 0.05, length( side ) ); vec3 face = normalize( cross( side, way ) + 0.0001 * toEye );
    float end = min( s, 1.0 - s ) / 0.075; float taper = end < 1.0 ? sqrt( max( 0.0, 1.0 - ( 1.0 - end ) * ( 1.0 - end ) ) ) : 1.0;
    float a = position.x; vN = side * cos( a ) + face * sin( a ); vN = normalize( vN + way * ( s > 0.5 ? 1.0 : - 1.0 ) * ( 1.0 - taper ) * 1.2 );
    vP = here.xyz + ( side * cos( a ) + face * sin( a ) ) * here.w * taper; vOn = vec2( s, a ); vHow = how;
    gl_Position = projectionMatrix * modelViewMatrix * vec4( vP, 1.0 );
  }`;
// Wet: a soft light from this side of them, a hard shine, and the dark between them the further in they are.
const FRAG = `
  uniform vec4 uHole; uniform float uSquare; uniform float uT; uniform vec3 uEye; uniform vec3 uLampPos; uniform float uLamp; uniform float uInside; varying vec3 vN; varying vec3 vP; varying vec2 vOn; varying vec3 vHow;
  ${HOLE}
  void main() {
    if ( notThere( vP ) ) discard;
    vec3 n = normalize( vN ); vec3 eye = normalize( uEye - vP );
    float rings = 0.5 + 0.5 * sin( vOn.x * vHow.y ); float band = smoothstep( 0.035, 0.0, abs( vOn.x - vHow.z ) - 0.045 );
    vec3 key = normalize( vec3( - 0.35, 1.0, 0.75 ) ); vec3 toLamp = uLampPos - vP; float off = length( toLamp ); toLamp /= off;
    float deep = max( 0.0, ${HOLE_Z.toFixed(3)} - vP.z );
    float dark = exp( - deep * 1.9 );
    float lit = 0.10 + 0.60 * max( 0.0, 0.75 * dot( n, key ) + 0.25 ) + 0.55 * max( 0.0, dot( n, toLamp ) ) / ( 1.0 + off * off );
    float far = 1.0 / ( 1.0 + pow( off / 1.9, 5.0 ) ); // (out here it's the lamp's light, and it stops where that does)
    float reach = deep > 0.0 ? dark * uInside : far;
    float skin = ( 0.30 + 0.16 * vHow.x ) * ( 0.74 + 0.26 * rings ) * ( 1.0 + 0.35 * band ) * ( 0.62 + 0.38 * dot( n, eye ) );
    float shine = pow( max( 0.0, dot( n, normalize( key + eye ) ) ), 46.0 ) * ( 0.45 + 0.35 * rings ) + 0.35 * pow( max( 0.0, dot( n, normalize( toLamp + eye ) ) ), 30.0 );
    gl_FragColor = vec4( vec3( uLamp * reach * ( skin * lit + 0.40 * shine ) ), 1.0 );
    #include <colorspace_fragment>
  }`;

// The swirl, seen through from this side (added on), and what's at the back of it (black: no stars in there).
const SWIRL = `
  uniform vec4 uHole; uniform float uSquare; uniform float uT; uniform vec3 uEye; uniform float uLamp; uniform float uSwirl; uniform float uInside; varying vec3 vP;
  ${HOLE}
  float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
  float fbm( vec2 p ) { float v = 0.0, a = 0.5; for ( int i = 0; i < 4; i ++ ) { v += a * noise( p ); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    float d = holeAt( vP.xy ); if ( d > 1.3 || uHole.z < 0.004 ) discard;
    vec2 q = ( vP.xy - uHole.xy ) / uHole.zw; float r = length( q ); float a = atan( q.y, q.x );
    float tw = a + 2.6 * log( r + 0.04 ) - uT * 0.9; vec2 sw = vec2( cos( tw ), sin( tw ) ) * r; float n = fbm( sw * 3.2 + vec2( uT * 0.35, - uT * 0.2 ) ); float arms = 0.5 + 0.5 * sin( tw * 3.0 + n * 5.0 );
    float in_ = smoothstep( 1.0, 0.90, d );
    // It thins from the middle out.
    float left = clamp( uSwirl * 1.7 - 0.7 * ( 1.0 - r ), 0.0, 1.0 ) * uSwirl;
    float glow = in_ * left * ( 0.04 + 0.34 * arms * arms ) * ( 0.25 + 0.85 * n );
    float rim = ( d < 1.0 ? smoothstep( 0.90, 1.0, d ) : smoothstep( 1.10, 1.0, d ) * 0.30 ) * ( 0.45 + 0.75 * noise( vec2( a * 3.0 - uT * 1.3, uT * 0.8 ) ) );
    gl_FragColor = vec4( vec3( uInside * ( glow + 0.11 * rim ) ), 1.0 );
  }`;
const PLAIN = 'uniform vec3 uAt; varying vec3 vP; void main() { vP = position + uAt; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';

const A = [0, 0, 0];
const B = [0, 0, 0];
const W1 = [0, 0, 0];
// k 0 .. 1 of the way from `a` to `b` by the points between (a line through them all, eased at both ends), into a.
function route(a, between, b, k) {
  const n = between.length + 1;
  const x = k * n;
  const i = Math.min(n - 1, Math.floor(x));
  const f = x - i;
  const at = (j) => (j <= 0 ? a : j >= n ? b : between[j - 1]);
  const [p, q, r, u] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const o = ROUTE;
  for (let c = 0; c < 3; c++) o[c] = 0.5 * (2 * q[c] + (r[c] - p[c]) * f + (2 * p[c] - 5 * q[c] + 4 * r[c] - u[c]) * f * f + (3 * q[c] - p[c] - 3 * r[c] + u[c]) * f * f * f);
  for (let c = 0; c < 3; c++) a[c] = o[c];
}
const ROUTE = [0, 0, 0];

// gathers: [{ shape, thing (name, for the film to say where it is), from, by (they're all there), sink: [from, to] (they go into
// what it's become) or null, till, back (they're home again), via (a point they all go by),
// closes: [from, to] (a head's a head by then: the ones it was are in it) }], in the film's own time.
export function buildBeyond(gathers, own) {
  const uniforms = {
    uPoints: { value: null }, uHole: { value: new THREE.Vector4(HOLE_X, 1.1, 0, 0) }, uSquare: { value: 2 }, uT: { value: 0 }, uEye: { value: new THREE.Vector3(0, 1.3, 5) },
    uLampPos: { value: new THREE.Vector3(0.14, 1.52, -0.36) }, uLamp: { value: 0 }, uInside: { value: 1 }, uSwirl: { value: 1 },
  };
  const data = new Float32Array(WORMS * POINTS * 4);
  const points = own(new THREE.DataTexture(data, POINTS, WORMS, THREE.RGBAFormat, THREE.FloatType));
  points.minFilter = points.magFilter = THREE.NearestFilter;
  points.needsUpdate = true;
  uniforms.uPoints.value = points;

  const geometry = own(new THREE.InstancedBufferGeometry());
  const position = [];
  const index = [];
  for (let i = 0; i <= RINGS; i++) {
    const u = i / RINGS;
    const s = u - Math.sin(u * TAU) * 0.075; // (closer together at its ends)
    for (let k = 0; k <= SIDES; k++) position.push((k / SIDES) * Math.PI, s, 0);
  }
  for (let i = 0; i < RINGS; i++) {
    for (let k = 0; k < SIDES; k++) {
      const a = i * (SIDES + 1) + k;
      index.push(a, a + 1, a + SIDES + 1, a + 1, a + SIDES + 2, a + SIDES + 1);
    }
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  const how = new Float32Array(WORMS * 3);
  for (let i = 0; i < WORMS; i++) how.set([some(i, 11), 90 + 60 * some(i, 12), 0.22 + 0.10 * some(i, 13)], i * 3);
  geometry.setAttribute('how', new THREE.InstancedBufferAttribute(how, 3));
  geometry.instanceCount = WORMS;
  const worms = new THREE.Mesh(geometry, own(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: false })));

  // Behind them, in there: nothing, so the stars don't show; and the swirl over the hole.
  const sheet = (z, w, h, fragmentShader, more) => {
    const at = new THREE.Vector3(HOLE_X, 1.1, z);
    const m = new THREE.Mesh(own(new THREE.PlaneGeometry(w, h)), own(new THREE.ShaderMaterial({ uniforms: { ...uniforms, uAt: { value: at } }, vertexShader: PLAIN, fragmentShader, fog: false, ...more })));
    m.position.copy(at);
    return m;
  };
  const back = sheet(HOLE_Z - 1.5, 4.6, 4.2, `uniform vec4 uHole; uniform float uSquare; uniform float uT; uniform vec3 uEye; varying vec3 vP; ${HOLE} void main() { if ( uHole.z < 0.004 || notThere( vP ) ) discard; gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 ); }`);
  const swirl = sheet(HOLE_Z, 2.6, 2.8, SWIRL, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const m of [worms, back, swirl]) m.frustumCulled = false;

  // Who's in what.
  const parts = Array.from({ length: WORMS }, () => []);
  for (const g of gathers) {
    const shape = SHAPES[g.shape];
    for (let j = 0; j < shape.n; j++) parts[shape.first + j].push({ g, shape, line: shape.make(j), late: some(j, 31), door: shape.inside?.(j), closes: g.closes && j < 60 ? g.closes : null });
  }
  const luck = new Float32Array(WORMS * LUCK); // (each one's own numbers)
  for (let i = 0; i < WORMS; i++) for (let k = 0; k < LUCK; k++) luck[i * LUCK + k] = some(i, k);
  const m4 = new THREE.Matrix4();
  const v = new THREE.Vector3();

  // tau: their own time (it slows when they stop to listen); hear: [x, y, z, how much], what their heads go up to;
  // part: 0 .. 1, they draw back from the middle, for something coming up out of them; aside: the same,
  // to each side, for somebody standing there; dark: 0 .. 1, the lamp's out and it's them, everywhere; whereIs(thing): its matrix in the film's frame.
  function update(t, { tau = t, hear = null, part: apart = 0, aside = 0, dark = 0, whereIs }) {
    uniforms.uT.value = t;
    const [hx, hy] = [uniforms.uHole.value.x, uniforms.uHole.value.y];
    for (let i = 0; i < WORMS; i++) {
      const r = Math.sqrt(luck[i * LUCK + 1]) * 0.98;
      const a = luck[i * LUCK + 2] * TAU;
      const thick = 0.021 + 0.024 * luck[i * LUCK + 5];
      const speed = (0.34 + 0.34 * luck[i * LUCK + 3]) * (i % 2 ? 1 : -1);
      const long = (2.1 + 1.3 * luck[i * LUCK + 4]) * (i % 2 ? 1 : -1);
      const wide = lerp(0.22 + 0.16 * luck[i * LUCK + 6], 0.62, dark);
      let cx = hx + Math.cos(a) * r;
      let cy = hy + Math.sin(a) * r * 1.15;
      let cz = HOLE_Z - 0.12 - 1.05 * luck[i * LUCK + 7] ** 1.3;
      if (dark) {
        const out = 1 + 2.6 * (1 - dark);
        cx = 0.0 + Math.cos(a) * r * 1.9 * out;
        cy = 1.15 + Math.sin(a) * r * 1.45 * out;
        cz = 0.9 + 0.3 * luck[i * LUCK + 7];
      }
      const part = parts[i].find((p) => t > p.g.from && t < p.g.back);
      let gone = 0; // how much of the way there; and how thin it's got
      let thin = 1;
      if (part) {
        const { g } = part;
        if (g.sink) thin = 1 - ease(t, g.sink[0] + 0.3 * part.late, g.sink[1]);
        if (t > g.till) thin = g.sink ? ease(t, g.till, g.back) : thin;
        m4.copy(whereIs(g.thing));
      }
      const listens = hear && luck[i * LUCK + 8] < 0.62 ? hear[3] * (0.55 + 0.45 * luck[i * LUCK + 9]) : 0;
      for (let k = 0; k < POINTS; k++) {
        const s = k / (POINTS - 1);
        const u = tau * speed + s * long + i * 2.4;
        A[0] = cx + wide * (Math.sin(u + 1.3 * i) + 0.34 * Math.sin(2.3 * u + i));
        A[1] = cy + wide * (Math.cos(0.9 * u + 0.7 * i) + 0.34 * Math.sin(2.9 * u + 2 * i));
        A[2] = Math.min(cz + 0.15 * Math.sin(1.3 * u + 0.4 * i), dark ? 9 : HOLE_Z - 0.09);
        if (apart && cz > HOLE_Z - 0.72) {
          // (Each to its own side: the ones at the bottom less, so whatever it is sits in them.)
          const [ca, sa] = [Math.cos(a), Math.sin(a)];
          const by = (A[0] - hx) * ca + (A[1] - hy) * sa;
          const to = (0.17 + 0.27 * Math.abs(ca) + 0.20 * Math.max(0, sa)) * (0.95 + 0.35 * luck[i * LUCK + 18]);
          const go = Math.max(0, to - by) * apart;
          A[0] += ca * go;
          A[1] += sa * go;
        }
        if (aside && cz > HOLE_Z - 0.85) {
          const to = (0.30 + 0.20 * luck[i * LUCK + 18]) * ease(A[1], 0.05, 0.55);
          A[0] += (a > Math.PI / 2 && a < Math.PI * 1.5 ? -1 : 1) * Math.max(0, to - (A[0] - hx) * (a > Math.PI / 2 && a < Math.PI * 1.5 ? -1 : 1)) * aside;
        }
        if (listens) {
          // Its head comes up, and through.
          const w = ease(s, 0.40, 1) * listens;
          B[0] = lerp(hx, hear[0], 0.16 + 0.34 * luck[i * LUCK + 16]) + 0.025 * Math.sin(t * 1.9 + i);
          B[1] = lerp(hy + 0.9 * (luck[i * LUCK + 17] - 0.5), hear[1], 0.35) + 0.025 * Math.sin(t * 1.5 + 2 * i);
          B[2] = HOLE_Z + 0.22 + 0.55 * luck[i * LUCK + 10];
          W1[0] = hx - 0.06 - 0.38 * luck[i * LUCK + 16];
          W1[1] = hy + 0.62 * (luck[i * LUCK + 17] - 0.5);
          W1[2] = HOLE_Z;
          route(A, [W1], B, w);
        }
        let w = thick * (1 + 0.14 * Math.sin(s * 21 - tau * 5 * Math.sign(speed) + i));
        if (dark) w = 0.075 * ease(dark, 0, 0.25);
        if (part) {
          const { g, shape, line, late, door, closes } = part;
          // Out of the hole by its head; and in the same way.
          const lag = 0.42 * (1 - s) + 0.30 * late;
          const span_ = (g.by - g.from) * 0.55;
          gone = ease(t, g.from + lag * (g.by - g.from) * 0.62, g.from + lag * (g.by - g.from) * 0.62 + span_);
          if (t > g.till) gone *= 1 - (g.sink ? 1 : ease(t, g.till + 0.3 * lag, g.back - 0.1));
          if (gone > 0) {
            line(s, B, t);
            // (They never quite stop.)
            const live = thin * (1 - 0.6 * ease(t, g.by - 0.4, g.by + 0.4)) * shape.thick * 1.6;
            v.set(B[0] + live * Math.sin(t * 3.1 + s * 9 + i), B[1] + live * Math.sin(t * 2.7 + s * 8 + 2 * i), B[2] + live * Math.sin(t * 2.3 + s * 7 + 3 * i)).applyMatrix4(m4);
            B[0] = v.x;
            B[1] = v.y;
            B[2] = v.z;
            // (Through the hole, and not beside it.)
            const [ox, oy] = [B[0] - hx, B[1] - hy];
            const o = Math.max(1, Math.hypot(ox, oy) / 0.40);
            W1[0] = g.via ? hx - 0.12 + 0.2 * (luck[i * LUCK + 14] - 0.5) : hx + ox / o + 0.10 * (luck[i * LUCK + 14] - 0.5);
            W1[1] = g.via ? hy - 0.36 + 0.1 * (luck[i * LUCK + 15] - 0.5) : hy + oy / o + 0.16 * (luck[i * LUCK + 15] - 0.5);
            W1[2] = HOLE_Z;
            const hidden = door && (t < g.till ? ease(gone, 0.70, 0.98) : 1);
            if (door && gone > 0.66 && t < g.till) {
              v.set(...door).applyMatrix4(m4);
              A[0] = lerp(v.x, B[0], hidden);
              A[1] = lerp(v.y, B[1], hidden);
              A[2] = lerp(v.z, B[2], hidden);
              w = shape.thick * ease(hidden, 0, 0.4);
            } else {
              route(A, g.via ? [W1, g.via] : [W1], B, gone);
              w = lerp(w, shape.thick, ease(gone, 0.25, 1)) * (door ? 1 - ease(gone, 0.5, 0.66) : 1);
            }
            if (closes) w *= 1 - ease(t, closes[0] + 0.5 * late, closes[1]);
          }
          w *= thin;
        }
        const to = (i * POINTS + k) * 4;
        data[to] = A[0];
        data[to + 1] = A[1];
        data[to + 2] = A[2];
        data[to + 3] = w;
      }
    }
    points.needsUpdate = true;
  }
  return { worms, back, swirl, uniforms, update, data };
}
