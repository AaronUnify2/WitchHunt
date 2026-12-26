// The Unlit Room (Dec 24; Aaron's idea, script and voice; docs/MEDIA_PLAN.md): what's on a television set standing in the road
// that isn't plugged into anything. A lamp clicks on. A man in a chair, his face never quite in the light, stars where the walls
// should be. Then a hole in the dark beside him, and what's on the other side of it (Dec 26, his: unlitBeyond.js): worms, with no
// shape till they hear one of ours; and they come out and take them, one after another, as he names them. One long shot. Black and
// white.
//
//  - Its room and everything that goes by are made ahead of time (tools/rooms/unlit.py), the host too (tools/people/films.py).
//    The picture on the little set is the road itself, with Tom from behind (tools/rooms/art/unlit_road.png).
//  - One lamp lights all of it, worked out in the paint (LAMP below): nothing's added to the world's own lamps.
//  - Everything's worked out from the film's own time and the cues (`cues`: when each line begins; `talk`: when he's talking),
//    so it's retimed by changing them, and can be run to any moment.
//
// Its frame: x right, y up from the floor, z toward the camera.

import * as THREE from 'three';
import { buildRoom } from './rooms.js';
import { buildPerson } from './people.js';
import { FilmActor } from './filmActor.js';
import { filmGroup } from './filmFiles.js';
import { filmPaint, mouthAt, talkingAt, blinkAt } from './filmPaint.js';
import { buildBeyond, beatAt, HEAD, HOLE, HOLE_X, HOLE_Z } from './unlitBeyond.js';
import { config } from '../config.js';

export const FILES = { rooms: ['unlit'], people: ['lamplit'] };

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => {
  const k = clamp((t - a) / Math.max(1e-6, b - a));
  return k * k * (3 - 2 * k);
};

// What goes by, and when: from (out in the dark) to `at` (in the light) by `there`, drifting on by `on` a second till `go`, then
// to `out` over `last`; turn: [x, y, z] it's turned by there, and spin: how fast it goes on turning.
const DARK = [2.9, 1.35, -0.9];
const NEAR = [0.80, 1.10, 0.30]; // just out of the hole
const COAT = [0.80, 1.50, 0.10]; // its collar, when it's hanging in the light
export function passing(c) {
  return {
    porch: { start: c.hear - 1.0, there: c.hear + 1.3, go: c.hear + 5.4, last: 2.4, from: [-0.6, 2.9, 0.9], at: [0.40, 0.74, 0.72], out: [0.1, -0.9, 1.5], on: [-0.012, 0.004, 0], turn: [0.10, -0.20, 0], spin: [0, 0.045, 0] },
    sticks: { start: c.witch - 3.2, there: c.witch - 0.6, go: c.witch + 2.0, last: 2.2, from: NEAR, at: [0.52, 1.05, 0.90], out: [-0.1, 2.6, 1.0], on: [-0.03, 0.015, 0.01], turn: [0, -0.3, 0.06], spin: [0, 0.42, 0.03] },
    moth: { start: c.wings - 2.3, there: c.wings - 0.2, go: c.wings + 2.0, last: 2.2, from: NEAR, at: [0.53, 1.06, 1.00], out: [0.25, 2.7, 0.5], on: [-0.03, 0.035, 0], turn: [-0.25, -0.35, 0.10], spin: [0, 0.1, 0] },
    cowboy: { start: c.stars - 2.1, there: c.stars - 0.1, go: c.stars + 2.4, last: 2.2, from: NEAR, at: [0.53, 1.02, 1.00], out: [1.5, 0.1, 2.5], on: [-0.02, -0.01, 0.02], turn: [0.30, 0.4, -0.12], spin: [0.05, 0.50, 0] },
    coat: { start: c.invent - 1.6, there: c.invent + 0.7, go: c.dress, last: 0.01, from: [0.80, 3.3, 0.0], at: COAT, out: COAT, on: [0, 0, 0], turn: [0, -0.18, 0], spin: [0, 0, 0] },
    antlers: { start: c.thin - 0.7, there: c.thin + 0.9, go: c.ground - 0.2, last: 2.4, from: DARK, at: [0.78, 0.86, 0.45], out: [0.5, 2.6, -0.4], on: [-0.02, 0.02, 0], turn: [0.1, -0.35, 0], spin: [0, 0.16, 0] },
    stairs: { start: c.ground + 0.5, there: c.ground + 2.7, go: c.told - 1.4, last: 2.8, from: DARK, at: [0.80, 0.72, 0.45], out: [2.0, 0.4, -2.8], on: [-0.02, 0.01, 0], turn: [0.06, -0.72, 0], spin: [0, 0.10, 0] },
    ranger: { start: c.consider + 0.2, there: c.consider + 2.5, go: c.road + 1.0, last: 2.0, from: DARK, at: [0.72, 1.04, 0.80], out: [0.3, 2.4, 0.9], on: [-0.012, 0.006, 0], turn: [0.26, 0, -0.14], spin: [0, 0.75, 0] },
  };
}
// Who takes what shape, and when (unlitBeyond.js): out of the hole from `from`, in it by `by`, gone into the thing itself over
// `sink`, and home by `back`.
export function gathering(c) {
  const g = (shape, thing, at, last) => ({ shape, thing, from: at - 3.0, by: at - 0.1, sink: [at + 0.35, at + 1.35], till: at + 1.4, back: at + last });
  return [
    { ...g('witch', 'sticks', c.witch, 3.4), from: c.witch - 3.6 },
    { ...g('moth', 'moth', c.wings, 3.4), from: c.wings - 2.7 },
    { ...g('hat', 'cowboy', c.stars, 3.0), from: c.stars - 2.6 },
    // Up under its hem, and into it.
    { shape: 'body', thing: 'body', from: c.invent + 0.2, by: c.dress + 0.6, sink: null, till: 1e9, back: c.shut, via: [COAT[0] + 0.04, 0.34, COAT[2] - 0.05] },
    { shape: 'body', thing: 'body', from: c.strong - 3.2, by: c.strong + 1.4, sink: null, closes: [c.shape - 1.6, c.shape + 0.5], till: 1e9, back: c.consider + 3 },
  ];
}
// The coat with somebody in it: { at, yaw, step (his walk), on } in the film's frame, or null. In front of the lamp, then back in
// through the hole; and again, out through it, and by behind the lamp and the chair.
export function wearing(c, t) {
  if (t >= c.dress && t < c.shut) {
    const k = ease(t, c.dress + 1.7, c.shut - 0.5);
    return { at: [lerp(COAT[0], HOLE_X, ease(k, 0, 0.75)), COAT[1], lerp(COAT[2], -2.5, k * k)], yaw: -0.18 + 0.28 * ease(t, c.dress + 0.2, c.dress + 1.5) + 2.9 * ease(k, 0.02, 0.42), step: k * 4 };
  }
  if (t >= c.strong - 3.2 && t < c.consider + 3) {
    const come = clamp((t - (c.walk - 0.7)) / 1.9);
    const by = clamp((t - (c.walk + 0.9)) / 4.6);
    const turned = ease(t, c.walk + 0.7, c.walk + 1.7);
    if (by >= 1) return null;
    return { at: [HOLE_X - 3.6 * by ** 1.25, COAT[1], lerp(-1.50, -0.86, come)], yaw: -0.10 - 1.35 * turned, step: come * 2.2 + by * 6.5 };
  }
  return null;
}
// Where one is at time t, or null when it's not about.
export function drift(p, t, out = { at: [0, 0, 0], turn: [0, 0, 0] }) {
  if (t < p.start || t > p.go + p.last) return null;
  const come = ease(t, p.start, p.there);
  const gone = ((t - p.go) / p.last) ** 2 * (t > p.go ? 1 : 0);
  for (let i = 0; i < 3; i++) {
    out.at[i] = lerp(lerp(p.from[i], p.at[i] + p.on[i] * (t - p.there), come), p.out[i], gone);
    out.turn[i] = p.turn[i] + p.spin[i] * (t - p.there) + (1 - come) * [0.5, 0.9, 0.35][i];
  }
  return out;
}

// The lamp, in the paint: a pool under its shade, a little out of the top, and the set's own light when it's on.
const LAMP = `
  vec3 toLamp = uLampAt - vFilmP; float far = length( toLamp ); toLamp /= far;
  float pool = smoothstep( 0.02, 0.34, toLamp.y ) + 0.4 * smoothstep( 0.80, 0.96, - toLamp.y );
  float lampK = uLamp * pool * max( 0.0, 0.86 * dot( fn, toLamp ) + 0.14 ) / ( 1.0 + 1.0 * far * far + 0.30 * far * far * far * far );
  vec3 toSet = uSetAt - vFilmP; float setFar = length( toSet ); toSet /= setFar;
  float setK = uSet * max( 0.0, 0.7 * dot( fn, toSet ) + 0.3 ) * smoothstep( -0.1, 0.5, dot( - toSet, uSetWay ) ) / ( 1.0 + 3.0 * setFar * setFar );
  diffuseColor.rgb *= uLow + 3.3 * lampK + 0.9 * setK;`;

// What goes by has the light on its face, as if the lamp were this side of it: its pool's the same one, so it comes out of the
// dark and goes back into it.
const KEY = `
  vec3 toKey = normalize( uKeyAt - vFilmP ); float off = length( uLampAt - vFilmP );
  float keyK = uLamp * max( 0.0, 0.80 * dot( fn, toKey ) + 0.20 ) / ( 1.0 + pow( off / 1.45, 5.0 ) );
  vec3 toLamp = normalize( uLampAt - vFilmP ); keyK += 0.55 * uLamp * max( 0.0, dot( fn, toLamp ) ) / ( 1.0 + pow( off / 1.3, 5.0 ) );
  vec3 toSet = uSetAt - vFilmP; float setFar = length( toSet ); toSet /= setFar;
  float setK = uSet * max( 0.0, dot( fn, toSet ) ) / ( 1.0 + 6.0 * setFar * setFar );
  diffuseColor.rgb *= uLow * 0.6 + 1.05 * keyK + 0.5 * setK;`;

// Taking its shape: it comes up through them in specks, dark at its edges. And what's past the hole is only there through it.
const FORM = `
  if ( uForm < 1.0 ) { vec2 g = vMapUv * 260.0; vec2 i = floor( g ), f = fract( g ); f = f * f * ( 3.0 - 2.0 * f );
    vec4 h = fract( sin( vec4( dot( i, vec2( 127.1, 311.7 ) ), dot( i + vec2( 1.0, 0.0 ), vec2( 127.1, 311.7 ) ), dot( i + vec2( 0.0, 1.0 ), vec2( 127.1, 311.7 ) ), dot( i + 1.0, vec2( 127.1, 311.7 ) ) ) ) * 43758.5453 );
    float n = mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y ); if ( n > uForm * 1.02 ) discard; diffuseColor.rgb *= 0.35 + 0.65 * smoothstep( 0.0, 0.18, uForm * 1.02 - n ); }`;
const THROUGH = `
  vec3 inFilm = ( uToFilm * vec4( vFilmP, 1.0 ) ).xyz; if ( notThere( inFilm ) ) discard;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.11 * uLamp ) * ( 0.4 + 0.6 * max( 0.0, dot( fn, toKey ) ) ), smoothstep( 0.0, 1.2, ${HOLE_Z.toFixed(2)} - inFilm.z ) * 0.75 ) * ( 1.0 + 1.5 * smoothstep( - 0.4, 0.2, ${HOLE_Z.toFixed(2)} - inFilm.z ) );`;

// In there with them: its light's theirs.
const INSIDE = `
  vec3 inFilm = ( uToFilm * vec4( vFilmP, 1.0 ) ).xyz; if ( notThere( inFilm ) ) discard;
  diffuseColor.rgb *= uLamp * uInside * ( 0.10 + 0.95 * max( 0.0, 0.8 * dot( fn, normalize( uKeyAt - vFilmP ) ) + 0.2 ) ) * exp( - 2.6 * max( 0.0, ${(HOLE_Z - 0.25).toFixed(2)} - inFilm.z ) );`;

function stars(n) {
  const at = new Float32Array(n * 3);
  const how = new Float32Array(n * 3);
  const h = (i, k) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let i = 0; i < n; i++) {
    const a = (h(i, 1) - 0.5) * 2.7;
    const up = (h(i, 2) - 0.42) * 1.5;
    const r = 11 + 9 * h(i, 3);
    at.set([Math.sin(a) * Math.cos(up) * r, 1.2 + Math.sin(up) * r, -Math.cos(a) * Math.cos(up) * r], i * 3);
    how.set([0.25 + 0.75 * h(i, 4) ** 3, h(i, 5) * 6.28, 0.6 + h(i, 6)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('how', new THREE.BufferAttribute(how, 3));
  return g;
}

export const buildUnlitFilm = (spec) => filmGroup(FILES, (group) => assemble(group, spec));

function assemble(group, spec) {
  const { cues, talk = [] } = spec;
  const trash = [];
  const own = (x) => (trash.push(x), x);
  const set = buildRoom('unlit', { pivots: 'own', soft: null });
  const { meshes, header } = set;
  const lamp = { uKeyAt: { value: new THREE.Vector3(), type: 'vec3' }, uLampAt: { value: new THREE.Vector3(), type: 'vec3' }, uLamp: { value: 0 }, uLow: { value: 0.03 }, uSetAt: { value: new THREE.Vector3(), type: 'vec3' }, uSetWay: { value: new THREE.Vector3(0, 0, 1), type: 'vec3' }, uSet: { value: 0 } };
  const paint = own(filmPaint({ map: set.material.map, vertexColors: true, glsl: LAMP, uniforms: lamp }));
  const passes = own(filmPaint({ map: set.material.map, vertexColors: true, glsl: KEY, uniforms: lamp }));
  const bright = () => own(new THREE.MeshBasicMaterial({ map: set.material.map, vertexColors: true, fog: false, color: 0x000000 }));
  group.add(set.group);
  for (const m of Object.values(meshes)) {
    m.castShadow = m.receiveShadow = false;
    m.frustumCulled = false;
    m.material = paint;
  }
  const { shade, chain, coat, hanger, coatOn, porch, porchLit, rocker, sticks, moth, wingL, wingR, cowboy, ranger, antlers, stairs, tv, screen, flex } = meshes;
  flex.visible = false; // (the one in the road's)
  for (const m of [shade, porchLit, screen]) m.material = bright();
  for (const m of [coat, hanger, porch, rocker, ranger, antlers, stairs, tv]) m.material = passes;
  const forms = [];
  for (const [cue, ...parts] of [['witch', sticks], ['wings', moth, wingL, wingR], ['stars', cowboy]]) {
    const uForm = { value: 1 };
    const m = own(filmPaint({ map: set.material.map, vertexColors: true, glsl: KEY + FORM, uniforms: { ...lamp, uForm } }));
    for (const p of parts) p.material = m;
    forms.push([cue, uForm]);
  }
  // What goes together.
  const put = (part, whole, ...at) => {
    whole.add(part);
    part.position.set(...at);
    return part;
  };
  put(hanger, coat, 0, 0.0, 0);
  put(porchLit, porch, 0, 0, 0);
  put(rocker, porch, 0.18, 0.078, 0.075);
  rocker.rotation.y = -0.35;
  put(wingL, moth, 0.010, 0.006, 0);
  put(wingR, moth, -0.010, 0.006, 0);
  const [sw, sh, sx, sy, sz] = header.screen;
  put(screen, tv, sx, sy, sz - 0.012);
  // Something else on it, a long way back: it heard him, and there he is.
  const other = put(new THREE.Mesh(own(new THREE.PlaneGeometry(0.044, 0.064)), own(new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uForm: { value: 0 }, uOn: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: OTHER, transparent: true, depthWrite: false, fog: false,
  }))), tv, sx + sw * 0.030, sy + sh * 0.150, sz + 0.0012);
  // The porches, a long way off, when he says how long they've been telling them.
  const dim = own(new THREE.MeshBasicMaterial({ map: set.material.map, vertexColors: true, fog: false, color: 0x000000 }));
  const far = [[-2.6, 1.6, -5.4, 0.5], [1.9, 2.2, -6.2, -0.4], [3.0, 0.6, -5.0, -0.7], [-0.9, 2.8, -7.4, 0.2], [0.75, 1.45, -8.2, -0.1], [-3.9, 0.5, -7.0, 0.6]].map(([x, y, z, turn], i) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = turn;
    g.scale.setScalar(1.3 + 0.3 * (i % 3));
    for (const [geometry, material] of [[porchLit.geometry, porchLit.material], [porch.geometry, dim]]) {
      const m = new THREE.Mesh(geometry, material);
      m.frustumCulled = false;
      g.add(m);
    }
    group.add(g);
    return g;
  });
  const sky = own(stars(420));
  const starry = own(new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOn: { value: 1 }, uSize: { value: 0.05 } },
    vertexShader: 'attribute vec3 how; uniform float uT; uniform float uSize; varying float vOn; void main() { vOn = how.x * ( 0.72 + 0.28 * sin( uT * how.z * 1.7 + how.y ) ); vec4 p = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * p; gl_PointSize = max( 1.0, ( 1.0 + how.x * 1.6 ) * uSize ); }',
    fragmentShader: 'uniform float uOn; varying float vOn; void main() { gl_FragColor = vec4( vec3( min( 1.0, 1.7 * vOn ) * uOn ), 1.0 ); }',
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    fog: false,
  }));
  const nothing = new THREE.Mesh(own(new THREE.SphereGeometry(26, 16, 10)), own(new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, fog: false }))); // where the walls should be
  nothing.frustumCulled = false;
  group.add(nothing);
  const points = new THREE.Points(sky, starry);
  points.frustumCulled = false;
  points.onBeforeRender = (r) => {
    starry.uniforms.uSize.value = r.getDrawingBufferSize(SIZE).y / 460;
  };
  group.add(points);
  // Dust in the lamplight.
  const beam = new THREE.Mesh(own(new THREE.CylinderGeometry(0.25, 1.35, 1.45, 40, 1, true)), own(new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 } },
    vertexShader: 'varying float vY; varying float vRim; void main() { vY = uv.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vRim = abs( dot( normalize( normalMatrix * normal ), normalize( - p.xyz ) ) ); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float uOn; varying float vY; varying float vRim; void main() { gl_FragColor = vec4( vec3( 0.055 * uOn * pow( vY, 1.6 ) * vRim * vRim ), 1.0 ); }',
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
  })));
  beam.position.set(header.lamp[0], 1.46 - 0.725, header.lamp[2]);
  group.add(beam);

  const body = buildPerson('lamplit', { height: config.people.lamplit.height });
  const skin = own(filmPaint({ map: body.map, person: body, glsl: LAMP, uniforms: lamp }));
  const he = new FilmActor(body, skin, group);
  const things = { coat, porch, sticks, moth, cowboy, antlers, stairs, ranger };
  const path = passing(cues);
  // The other side, and what comes out of it. The coat once it's on: only seen through the hole when it's past it; and a head.
  const beyond = buildBeyond(gathering(cues), own);
  group.add(beyond.back, beyond.worms, beyond.swirl);
  const through = { ...lamp, uToFilm: { value: new THREE.Matrix4(), type: 'mat4' }, uHole: { ...beyond.uniforms.uHole, type: 'vec4' }, uSquare: beyond.uniforms.uSquare, uT: beyond.uniforms.uT, uEye: { ...beyond.uniforms.uEye, type: 'vec3' } };
  coatOn.material = own(filmPaint({ map: set.material.map, vertexColors: true, glsl: KEY + THROUGH, more: HOLE, uniforms: through }));
  const head = new THREE.Mesh(own(blank()), own(filmPaint({ map: null, low: [0.115, 0.115, 0.115], glsl: KEY + THROUGH, more: HOLE, uniforms: through })));
  head.position.set(...HEAD);
  coatOn.add(head);
  beyond.worms.onBeforeRender = (r, sc, camera) => {
    beyond.uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    group.worldToLocal(beyond.uniforms.uEye.value);
  };
  coatOn.onBeforeRender = head.onBeforeRender = beyond.back.onBeforeRender = beyond.worms.onBeforeRender;
  // The sandwich (Aaron, Dec 26: "weird things that exist in the potential realm"). It's got eyes; their pupils go where they're shaken.
  const { sandwich, pupil } = meshes;
  const inside = own(filmPaint({ map: set.material.map, vertexColors: true, glsl: INSIDE, more: HOLE, uniforms: { ...through, uInside: beyond.uniforms.uInside } }));
  sandwich.material = pupil.material = inside;
  sandwich.scale.setScalar(1.85);
  const { x: ex, y: ey, z: ez, r: er, tilt } = header.eyes;
  const pupils = [-1, 1].map((s) => {
    const eye = new THREE.Group();
    eye.position.set(s * ex, ey, ez);
    eye.rotation.x = (tilt * Math.PI) / 180;
    const p = s < 0 ? pupil : new THREE.Mesh(pupil.geometry, inside);
    p.frustumCulled = false;
    eye.add(p);
    sandwich.add(eye);
    return p;
  });
  const somebody = new THREE.Matrix4();
  const turn = new THREE.Euler();
  const whereIs = (name) => {
    if (name === 'body') return somebody;
    const o = things[name];
    o.updateMatrix();
    return o.matrix;
  };
  const at = { at: [0, 0, 0], turn: [0, 0, 0] };
  const v = new THREE.Vector3();
  const [cx, cturn] = header.chair;
  const TURN = (cturn * Math.PI) / 180;

  return {
    film,
    dispose: () => {
      set.dispose();
      he.mesh.skeleton.dispose();
      trash.forEach((x) => x.dispose());
    },
  };

  function film(t) {
    const on = t >= cues.lamp && t < cues.out ? 1 : 0;
    // (An old bulb: it comes up over a moment, wavers when a thing with a shape's about, and all but goes out as the coat fills.)
    const near = Math.max(ease(t, cues.dress - 0.4, cues.dress + 0.2) * (1 - ease(t, cues.shut - 0.8, cues.shut)), ease(t, cues.walk - 0.4, cues.walk + 0.6) * (1 - ease(t, cues.consider - 0.4, cues.consider + 0.4)));
    const blink = 1 - 0.94 * (Math.abs(t - cues.dress) < 0.07 || Math.abs(t - cues.dress - 0.20) < 0.03 ? 1 : 0);
    const glow = on * Math.min(1, 0.35 + (t - cues.lamp) * 5) * (1 - 0.10 * near * (0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7.3))) * blink;
    lamp.uLamp.value = glow;
    lamp.uLow.value = t < cues.lamp ? 0.012 : 0.030;
    group.updateWorldMatrix(true, false);
    lamp.uLampAt.value.set(...header.lamp).applyMatrix4(group.matrixWorld);
    lamp.uKeyAt.value.set(0.05, 1.95, 2.3).applyMatrix4(group.matrixWorld);
    shade.material.color.setScalar(0.02 + 0.72 * glow);
    beam.material.uniforms.uOn.value = glow;
    starry.uniforms.uT.value = t;
    starry.uniforms.uOn.value = ease(t, 0, 0.5) * (1 - ease(t, cues.dark - 0.4, cues.dark));
    points.rotation.y = -0.004 * t;

    for (const [name, m] of Object.entries(things)) {
      const p = drift(path[name], t, at);
      m.visible = Boolean(p);
      if (!p) continue;
      m.position.set(...p.at);
      m.rotation.set(...p.turn);
    }
    for (const [cue, form] of forms) form.value = ease(t, cues[cue] + 0.25, cues[cue] + 1.25);
    // The coat, with somebody in it.
    const w = wearing(cues, t);
    coatOn.visible = Boolean(w);
    if (w) {
      const sway = Math.sin(w.step * Math.PI);
      coatOn.position.set(w.at[0], w.at[1] + 0.014 * Math.abs(sway), w.at[2]);
      coatOn.rotation.set(0.02, w.yaw, 0.022 * sway);
    }
    // (They're all of him the first time; the second, there's a head by the time he's said "a shape". Not the hands.)
    head.visible = Boolean(w) && t > cues.strong;
    head.scale.setScalar(0.88 + 0.36 * ease(t, cues.shape - 1.4, cues.shape + 0.3));
    if (w) coatOn.updateMatrix();
    else coatOn.matrix.compose(v.set(...COAT), coatOn.quaternion.setFromEuler(turn.set(0, -0.18, 0)), ONE);
    somebody.copy(coatOn.matrix);

    // The hole: round; then as tall as he is; the second time, a door.
    const { uHole, uSquare, uSwirl, uInside } = beyond.uniforms;
    const gap = ease(t, cues.open, cues.open + 1.6) * (1 - ease(t, cues.shut - 0.7, cues.shut)) + ease(t, cues.strong - 4.2, cues.strong - 2.4) * (1 - ease(t, cues.walk + 2.0, cues.walk + 3.0));
    const again = t > (cues.shut + cues.strong) / 2;
    const tall = again ? 1 : ease(t, cues.dress + 1.0, cues.dress + 2.4);
    const door = again ? ease(t, cues.shape + 0.1, cues.walk) : 0;
    uHole.value.set(HOLE_X, lerp(1.10, 0.99, tall), lerp(0.62, lerp(0.60, 0.50, door), tall) * gap, lerp(0.62, lerp(0.98, 0.97, door), tall) * gap);
    uSquare.value = 2 + 7 * door * door;
    uSwirl.value = again ? 0.75 * (1 - ease(t, cues.strong - 2.6, cues.strong - 0.4)) : 1 - 0.97 * ease(t, cues.open + 2.2, cues.sandwich + 0.7);
    const forming = ease(t, cues.witch - 2.6, cues.witch - 0.8) * (1 - ease(t, cues.stars + 2.2, cues.invent)) + ease(t, cues.dress - 1.6, cues.dress - 0.2) * (1 - ease(t, cues.shut, cues.shut + 0.1));
    uInside.value = glow * (1 - 0.62 * forming); // (so it's what they're making that's seen)
    beyond.back.visible = beyond.swirl.visible = gap > 0;
    // The sandwich: up out of them; it stops, and looks at us; and it goes under again.
    const up = ease(t, cues.sandwich, cues.sandwich + 1.5);
    const under = ease(t, cues.under, cues.under + 1.5);
    sandwich.visible = up > 0 && under < 1;
    if (sandwich.visible) {
      const k = up * (1 - under);
      const settle = Math.exp(-Math.max(0, t - cues.sandwich - 1.4) * 2.2) * Math.sin(Math.max(0, t - cues.sandwich - 1.4) * 9);
      sandwich.position.set(HOLE_X, 0.90 - 0.46 * (1 - k) + 0.012 * settle + 0.006 * Math.sin(t * 1.3), lerp(-2.35, -1.58, k));
      sandwich.rotation.set(0.20 + 0.45 * under, 1.5 * (1 - up) - 0.10 - 0.5 * under + 0.06 * settle, 0.05 + 0.30 * (1 - up) + 0.10 * settle - 0.25 * under);
      pupils.forEach((p, i) => {
        const [x, y] = pupilAt(t, cues, i);
        p.position.set(x * (er - 0.033), y * (er - 0.033), 0.0132);
      });
    }
    // They stop, to listen; a long time after, with the lamp out, they're not only in there.
    const still = slowed(t, cues.hear + 0.4, cues.hear + 5.2, 0.9);
    const listen = ease(t, cues.hear + 0.2, cues.hear + 1.9) * (1 - ease(t, cues.hear + 5.0, cues.hear + 6.2));
    const dark = ease(t, cues.out + 0.5, cues.dark);
    beyond.uniforms.uLamp.value = glow;
    for (const [k, m] of BIG) things[k].scale.setScalar(m);
    beyond.worms.visible = gap > 0 || dark > 0 || Boolean(w);
    if (beyond.worms.visible) beyond.update(t, { tau: t - 0.93 * still, part: ease(t, cues.sandwich - 0.5, cues.sandwich + 0.9) * (1 - ease(t, cues.under + 0.2, cues.under + 1.6)), aside: ease(t, cues.strong - 1.6, cues.strong + 0.6), hear: listen > 0 ? [path.porch.at[0], path.porch.at[1] + 0.2, 0, listen] : null, dark, whereIs });
    through.uToFilm.value.copy(group.matrixWorld).invert();
    if (porch.visible) rocker.rotation.x = 0.15 * Math.sin(t * 2.6);
    const lit = porch.visible ? 0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 5.3) : 0;
    const told = ease(t, cues.told - 0.2, cues.told + 0.8) * (1 - ease(t, cues.strong - 3.0, cues.strong - 1.6));
    porchLit.material.color.setScalar(Math.max(lit, 0.8 * told));
    far.forEach((m, i) => (m.visible = told > 0 && t > cues.told - 0.2 + i * 0.75 && t < cues.strong - 1.6));
    dim.color.setScalar(0.16 * told);
    if (moth.visible) {
      const beat = beatAt(t);
      wingL.rotation.y = -beat;
      wingR.rotation.y = beat;
    }

    // The set: it comes up out of the dark on its own, and it's on.
    const come = ease(t, cues.set - 1.1, cues.set + 1.6);
    const go = ease(t, cues.gone + 0.6, cues.night + 0.2);
    tv.visible = come > 0 && go < 1;
    if (tv.visible) {
      tv.position.set(lerp(1.75, 0.66, come) + 1.3 * go, 0.60 + 0.012 * Math.sin(t * 0.9), lerp(-1.6, 0.34, come) - 2.6 * go);
      tv.rotation.set(0, lerp(-1.1, -0.06, come) - 0.6 * go, 0.012 * Math.sin(t * 0.7));
      const warm = ease(t, cues.set + 0.5, cues.set + 1.7) * (1 - go);
      const flick = warm * (0.93 + 0.05 * Math.sin(t * 41) + 0.04 * Math.sin(t * 13.7));
      screen.material.color.setScalar(0.02 + 0.74 * flick);
      lamp.uSet.value = flick;
      tv.updateWorldMatrix(true, false);
      lamp.uSetAt.value.set(sx, sy, sz + 0.03).applyMatrix4(tv.matrixWorld);
      lamp.uSetWay.value.set(0, 0, 1).transformDirection(tv.matrixWorld);
      // It can hear him.
      const o = other.material.uniforms;
      o.uT.value = t;
      o.uForm.value = ease(t, cues.tall + 0.5, cues.tall + 2.4);
      o.uOn.value = flick * ease(t, cues.tall, cues.tall + 0.5) * (t < cues.gone ? 1 : 0);
      other.visible = o.uOn.value > 0;
    } else lamp.uSet.value = 0;

    // Him.
    const { shut, open } = skin.userData.face;
    shut.value = blinkAt(t, 3, 4.6);
    open.value = 0.85 * mouthAt(t, talk, 3);
    const says = talkingAt(t, talk);
    const breath = Math.sin(t * 1.25) * 0.006;
    he.sit(cx + 0.02, 0.43, 0.04, TURN + 0.10);
    // His hand's on the chain at the start, and at the end.
    const pull = Math.max(1 - ease(t, cues.lamp + 0.25, cues.lamp + 1.5), ease(t, cues.night - 0.3, cues.night + 0.9));
    const tug = 0.030 * (bump(t, cues.lamp, 0.16) + bump(t, cues.out, 0.16));
    // His eyes go to what's in the light, now and then; the rest of the time they're on us.
    let side = Math.max(0.9 * ease(t, cues.open + 0.6, cues.open + 1.6) * (1 - ease(t, cues.noshape - 0.4, cues.noshape + 0.6)), 0.8 * ease(t, cues.dress + 0.5, cues.dress + 1.3) * (1 - ease(t, cues.shut - 0.4, cues.shut + 0.6)));
    for (const p of Object.values(path)) side = Math.max(side, ease(t, p.there - 0.9, p.there - 0.1) * (1 - ease(t, p.there + 0.7, p.there + 1.5)));
    side = Math.max(side, 0.9 * ease(t, cues.set, cues.set + 0.9) * (1 - ease(t, cues.careful - 0.6, cues.careful + 0.2)), 0.7 * pull);
    he.set('spine', -0.10 + breath + 0.05 * pull, 0.10 * pull, 0);
    he.set('chest', 0.02, 0.05 * side, 0);
    he.set('neck', 0.03, 0.16 * side, 0);
    he.set('head', 0.05 + says * (0.035 * Math.max(0, Math.sin(t * 2.1) * 0.6 + Math.sin(t * 3.7) * 0.4)), 0.34 * side + says * 0.03 * Math.sin(t * 0.9), 0.02 + says * 0.02 * Math.sin(t * 0.7));
    // One knee over the other.
    he.set('hipL', -1.50, 0, 0.10);
    he.set('kneeL', 1.42);
    he.set('hipR', -1.74, 0.02, 0.17);
    he.set('kneeR', 1.24, 0, 0);
    const [lx, ly, lz] = [header.lamp[0] - 0.05, 1.27 - tug, header.lamp[2] + 0.06];
    chain.position.y = 1.48 - tug;
    chain.rotation.z = 0.05 * Math.sin((t - cues.lamp) * 5) * Math.exp(-Math.max(0, t - cues.lamp - 0.3) * 0.9) * (t > cues.lamp + 0.3 ? 1 : 0);
    // A turn of the hand on some of the lines.
    let say = 0;
    for (const k of ['noshape', 'dress', 'ground', 'strong', 'careful']) say = Math.max(say, ease(t, cues[k] - 0.2, cues[k] + 0.5) * (1 - ease(t, cues[k] + 1.5, cues[k] + 2.4)));
    v.set(cx + 0.36, 0.60, 0.26);
    if (pull > 0.75) {
      const k = (pull - 0.75) * 4;
      he.hold('L', lerp(lx - 0.12, lx, k), lerp(ly - 0.12, ly, k), lerp(lz + 0.10, lz, k), [0, 1, 0], [0.6, -1, 0.1], 0.012);
    } else {
      const k = pull / 0.75;
      he.reach('L', lerp(v.x + 0.02 * say, lx - 0.17, k), lerp(v.y + 0.10 * say, ly - 0.16, k), lerp(v.z + 0.06 * say, lz + 0.14, k), [1, -0.6, -0.4]);
      he.hand('L', [lerp(0.05, 0.8, k), lerp(-0.15 + 0.5 * say, 0.35, k), lerp(1, -0.3, k)], [lerp(-0.2 - 0.6 * say, -0.2, k), lerp(-1 + 1.2 * say, 0, k), lerp(0, 0.9, k)]);
    }
    he.reach('R', cx - 0.34, 0.60, 0.24, [-1, -0.6, -0.4]);
    he.hand('R', [0.0, -0.18, 1], [0.15, -1, 0]);
  }
}
const SIZE = new THREE.Vector2();
const ONE = new THREE.Vector3(1, 1, 1);
const BIG = Object.entries({ sticks: 1.25, moth: 1.6, cowboy: 1.45 });
// How much time's gone by standing still, by t: stopping over w from a, going again over w from b.
export function slowed(t, a, b, w) {
  const by = (x) => (t <= x ? 0 : t < x + w ? (t - x) ** 2 / (2 * w) : t - x - w / 2);
  return by(a) - by(b);
}
// Where one of the sandwich's pupils is in its eye (-1 .. 1 each way): down at the bottom of it, once it's done going round.
export function pupilAt(t, c, i) {
  let a = [0.42, -0.55][i];
  for (const [at, much] of [[c.sandwich + 1.25, 1], [c.sandwich + 2.5, 0.35], [c.under, 0.8]]) {
    const s = t - at;
    if (s > -0.6) a += much * [2.9, -3.4][i] * Math.min(1, (s + 0.6) / 0.6) * Math.exp(-Math.max(0, s) * 1.7) * Math.cos(Math.max(0, s) * [9.6, 8.1][i]);
  }
  return [Math.sin(a), -Math.cos(a)];
}
// A head, with nothing on it.
function blank() {
  const g = new THREE.SphereGeometry(1, 28, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const jaw = 1 - 0.24 * Math.max(0, -y) ** 1.4;
    p.setXYZ(i, x * 0.079 * jaw, y * 0.118, z * 0.093 * jaw + 0.008 * Math.max(0, -y) * (z > 0 ? 1 : -0.6));
  }
  g.computeVertexNormals();
  return g;
}
const bump = (t, a, w) => Math.max(0, 1 - Math.abs(t - a) / w);

// A knot of them on the road; then, a bit at a time, a man in a hat, from the front, as he is from behind.
const OTHER = `
  uniform float uT; uniform float uForm; uniform float uOn; varying vec2 vAt;
  float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
  float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
  float seg( vec2 p, vec2 a, vec2 b, float r ) { vec2 q = p - a, d = b - a; return length( q - d * clamp( dot( q, d ) / dot( d, d ), 0.0, 1.0 ) ) - r; }
  void main() {
    vec2 p = vec2( ( vAt.x - 0.5 ) * 0.6875, vAt.y ); float loose = 1.0 - uForm;
    vec2 w = vec2( noise( p * 17.0 + vec2( 0.0, uT * 2.6 ) ), noise( p * 17.0 + vec2( 9.0, - uT * 2.2 ) ) ) - 0.5; vec2 q = p + w * ( 0.03 + 0.26 * loose );
    float man = min( min( seg( q, vec2( 0.0, 0.50 ), vec2( 0.0, 0.66 ), 0.085 ), seg( q, vec2( 0.0, 0.80 ), vec2( 0.0, 0.83 ), 0.048 ) ), min( seg( q, vec2( - 0.045, 0.42 ), vec2( - 0.055, 0.05 ), 0.040 ), seg( q, vec2( 0.045, 0.42 ), vec2( 0.055, 0.05 ), 0.040 ) ) );
    man = min( man, min( seg( q, vec2( - 0.100, 0.68 ), vec2( - 0.118, 0.42 ), 0.030 ), seg( q, vec2( 0.100, 0.68 ), vec2( 0.118, 0.42 ), 0.030 ) ) );
    man = min( man, seg( q, vec2( - 0.085, 0.685 ), vec2( 0.085, 0.685 ), 0.036 ) ); man = min( man, seg( q, vec2( 0.0, 0.70 ), vec2( 0.0, 0.80 ), 0.030 ) );
    man = min( man, min( seg( q, vec2( - 0.095, 0.865 ), vec2( 0.095, 0.865 ), 0.012 ), seg( q, vec2( 0.0, 0.88 ), vec2( 0.0, 0.915 ), 0.046 ) ) );
    float heap = length( ( q - vec2( 0.0, 0.10 ) ) * vec2( 0.75, 1.5 ) ) - 0.15; float d = mix( heap, man, smoothstep( 0.05, 0.85, uForm ) );
    float in_ = smoothstep( 0.022, - 0.012, d ); gl_FragColor = vec4( vec3( 0.006 ), 0.93 * in_ * uOn );
  }`;
