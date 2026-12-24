// The Unlit Room (Dec 24; Aaron's idea, script and voice; docs/MEDIA_PLAN.md): what's on a television set standing in the road
// that isn't plugged into anything. A lamp clicks on. A man in a chair, his face never quite in the light, stars where the walls
// should be; and what he names drifts through the lamplight, one thing after another. One long shot. Black and white.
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
export function passing(c) {
  return {
    coat: { start: c.question + 1.6, there: c.suppose - 0.2, go: c.noshape + 1.9, last: 3.2, from: DARK, at: [0.80, 1.42, 0.10], out: [2.3, 2.1, -2.6], on: [-0.015, 0.004, 0.01], turn: [0, -0.25, 0], spin: [0, 0.06, 0] },
    porch: { start: c.hear - 1.9, there: c.hear + 1.0, go: c.witch - 1.5, last: 2.6, from: DARK, at: [0.74, 0.86, 0.62], out: [2.7, 0.9, -3.2], on: [-0.02, 0.004, 0], turn: [0.10, -0.34, 0], spin: [0, 0.045, 0] },
    sticks: { start: c.witch - 1.7, there: c.witch + 0.15, go: c.witch + 1.3, last: 2.4, from: DARK, at: [0.78, 1.02, 0.66], out: [-0.1, 2.5, 1.0], on: [-0.05, 0.02, 0.01], turn: [0, -0.3, 0.12], spin: [0, 0.5, 0.05] },
    moth: { start: c.wings - 1.6, there: c.wings + 0.25, go: c.wings + 1.2, last: 2.6, from: [2.7, 0.9, 0.2], at: [0.86, 1.05, 0.72], out: [0.25, 2.6, 0.4], on: [-0.04, 0.05, 0], turn: [-0.25, -0.35, 0.10], spin: [0, 0.1, 0] },
    cowboy: { start: c.stars - 1.5, there: c.stars + 0.35, go: c.stars + 1.5, last: 2.6, from: DARK, at: [0.72, 1.02, 0.86], out: [1.4, 0.2, 2.6], on: [-0.02, -0.01, 0.02], turn: [0.30, 0.4, -0.12], spin: [0.05, 0.55, 0] },
    coatOn: { start: c.dress - 2.2, there: c.dress + 0.2, go: c.thin - 1.6, last: 2.8, from: [2.8, 1.42, -0.6], at: [0.78, 1.44, 0.22], out: [2.2, 1.45, -2.2], on: [-0.015, 0, 0.02], turn: [0, -0.62, 0], spin: [0, 0.10, 0] },
    antlers: { start: c.thin - 1.4, there: c.thin + 0.5, go: c.ground + 0.4, last: 2.4, from: DARK, at: [0.78, 0.86, 0.45], out: [0.5, 2.4, -0.4], on: [-0.02, 0.02, 0], turn: [0.1, -0.35, 0], spin: [0, 0.16, 0] },
    stairs: { start: c.ground + 0.1, there: c.ground + 2.0, go: c.told - 0.2, last: 2.8, from: DARK, at: [0.80, 0.72, 0.45], out: [2.0, 0.4, -2.8], on: [-0.02, 0.01, 0], turn: [0.06, -0.72, 0], spin: [0, 0.10, 0] },
    ranger: { start: c.consider - 1.0, there: c.consider + 0.9, go: c.set - 0.9, last: 2.2, from: DARK, at: [0.72, 1.04, 0.80], out: [0.3, 2.3, 0.9], on: [-0.012, 0.006, 0], turn: [0.26, 0, -0.14], spin: [0, 0.75, 0] },
  };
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
  for (const m of [coat, hanger, coatOn, porch, rocker, sticks, moth, wingL, wingR, cowboy, ranger, antlers, stairs, tv]) m.material = passes;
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
  // Somebody else on it, a long way back.
  const tall = own(new THREE.MeshBasicMaterial({ map: own(faraway()), transparent: true, opacity: 0, depthWrite: false, fog: false }));
  const other = put(new THREE.Mesh(own(new THREE.PlaneGeometry(0.026, 0.052)), tall), tv, sx - sw * 0.138, sy + sh * 0.182, sz + 0.0012);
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
  const things = { coat, porch, sticks, moth, cowboy, coatOn, antlers, stairs, ranger };
  const path = passing(cues);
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
    // (An old bulb: it comes up over a moment, and wavers a little when a thing with a shape goes by.)
    const near = ease(t, cues.dress - 0.4, cues.dress + 0.2) * (1 - ease(t, cues.thin - 1.2, cues.thin - 0.4));
    const glow = on * Math.min(1, 0.35 + (t - cues.lamp) * 5) * (1 - 0.10 * near * (0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 7.3)));
    lamp.uLamp.value = glow;
    lamp.uLow.value = t < cues.lamp ? 0.012 : 0.030;
    group.updateWorldMatrix(true, false);
    lamp.uLampAt.value.set(...header.lamp).applyMatrix4(group.matrixWorld);
    lamp.uKeyAt.value.set(0.05, 1.95, 2.3).applyMatrix4(group.matrixWorld);
    shade.material.color.setScalar(0.02 + 0.72 * glow);
    beam.material.uniforms.uOn.value = glow;
    starry.uniforms.uT.value = t;
    starry.uniforms.uOn.value = lerp(1, 0, ease(t, cues.out + 0.7, cues.out + 2.0)) * ease(t, 0, 0.5);
    points.rotation.y = -0.004 * t;

    for (const [name, m] of Object.entries(things)) {
      const p = drift(path[name], t, at);
      m.visible = Boolean(p);
      if (!p) continue;
      m.position.set(...p.at);
      m.rotation.set(...p.turn);
    }
    // The coat again: somebody's got it on, and goes by behind the lamp on his feet.
    const walk = clamp((t - cues.strong - 0.4) / Math.max(0.1, cues.consider - 0.6 - cues.strong - 0.4));
    if (walk > 0 && walk < 1) {
      coatOn.visible = true;
      const step = walk * 9;
      coatOn.position.set(lerp(1.75, -1.95, walk), 1.50 + 0.016 * Math.abs(Math.sin(step * Math.PI)), -0.98);
      coatOn.rotation.set(0.03, -1.25 + 0.75 * ease(walk, 0.35, 0.5) * (1 - ease(walk, 0.62, 0.78)), 0.025 * Math.sin(step * Math.PI));
    }
    if (porch.visible) rocker.rotation.x = 0.15 * Math.sin(t * 2.6);
    const lit = porch.visible ? 0.94 + 0.06 * Math.sin(t * 9) * Math.sin(t * 5.3) : 0;
    const told = ease(t, cues.told - 0.6, cues.told + 0.6) * (1 - ease(t, cues.strong - 0.2, cues.strong + 1.4));
    porchLit.material.color.setScalar(Math.max(lit, 0.8 * told));
    far.forEach((m, i) => (m.visible = told > 0 && t > cues.told - 0.6 + i * 0.35 && t < cues.strong + 0.2 + i * 0.2));
    dim.color.setScalar(0.16 * told);
    if (moth.visible) {
      const beat = 0.30 + 0.62 * (0.5 + 0.5 * Math.sin(t * 7.5));
      wingL.rotation.y = -beat;
      wingR.rotation.y = beat;
    }

    // The set: it comes up out of the dark on its own, and it's on.
    const come = ease(t, cues.set - 1.1, cues.set + 1.6);
    const go = ease(t, cues.night - 2.0, cues.night + 0.6);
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
      // One second.
      tall.opacity = 0.86 * flick * ease(t, cues.tall, cues.tall + 0.18) * (1 - ease(t, cues.tall + 1.0, cues.tall + 1.12));
      other.visible = tall.opacity > 0;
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
    let side = 0;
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
    for (const k of ['suppose', 'dress', 'strong', 'careful']) say = Math.max(say, ease(t, cues[k] - 0.2, cues[k] + 0.5) * (1 - ease(t, cues[k] + 1.5, cues[k] + 2.4)));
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
const bump = (t, a, w) => Math.max(0, 1 - Math.abs(t - a) / w);

// Somebody tall, far back, out of a soft brush.
function faraway() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const g = c.getContext?.('2d');
  if (g?.ellipse) {
    g.filter = 'blur(1.6px)';
    g.fillStyle = '#101010';
    for (const [x, y, rx, ry] of [[16, 9, 4.6, 6], [16, 24, 9, 13], [16, 34, 7.5, 11], [8, 31, 3, 13], [24, 31, 3, 13], [12.5, 50, 4, 13], [19.5, 50, 4, 13]]) {
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0, 0, 7);
      g.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
