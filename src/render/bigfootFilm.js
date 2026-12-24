// The Bigfoot documentary (Dec 24; Aaron's idea, script and voices; docs/MEDIA_PLAN.md): a 1991 cable show comes to Earl's
// store to laugh at him. He's calm; he pours them coffee; and over his shoulder, out of the back window, somebody tall is
// standing at the trees. Nobody on it notices. Then the part they cut, which he filmed himself, in his own kitchen.
//
//  - Its sets and props are made ahead of time (tools/rooms/bigfoot.py), its people too (tools/people/films.py). The kitchen's
//    the farmhouse's own room, the one Tom's stood in as he watches it.
//  - Everything's worked out from the film's own time and the cues (the actor's `cues`: when each line begins; `talk`: when
//    each of them is talking), so it's retimed by changing them, and can be run to any moment.
//
// Its frame: x right, y up from the floor, z toward the camera.

import * as THREE from 'three';
import { buildRoom } from './rooms.js';
import { buildPerson } from './people.js';
import { FilmActor } from './filmActor.js';
import { filmGroup } from './filmFiles.js';
import { filmPaint, mouthAt, talkingAt, blinkAt } from './filmPaint.js';
import { config } from '../config.js';

export const FILES = { rooms: ['bigfoot'], people: ['earl', 'mystery'], borrowed: ['farmhouse'] };
export const SHOTS = ['title', 'front', 'mugs', 'pour', 'two', 'close', 'laugh', 'empty', 'map', 'sign', 'credits', 'home', 'over'];
export const HOME = 160; // where the kitchen's stood on the stage: Earl's chair

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (t, a, b) => {
  const k = clamp((t - a) / Math.max(1e-6, b - a));
  return k * k * (3 - 2 * k);
};

// Which shot time t is in. Each begins on its line, or a moment before (the cues; tests hold cutscenes.json's camera to it).
export function shotStarts(c) {
  return {
    title: 0, front: c.meet - 0.3, mugs: c.worms - 0.15, pour: c.coffee - 1.6, two: c.settle - 0.6, close: c.woods - 0.15,
    laugh: c.tv - 0.15, empty: c.no - 0.45, map: c.sure - 0.15, sign: c.real - 0.5, credits: c.credits, home: c.tape, over: c.end,
  };
}
export function shotAt(t, cues) {
  const starts = shotStarts(cues);
  let at = 'title';
  for (const s of SHOTS) if (t >= starts[s]) at = s;
  return at;
}

// Who's at the trees (0..1 there): when the film cuts in close on Earl he's been there a while. Gone when it cuts back.
export const shapeAt = (t, cues) => (shotAt(t, cues) === 'close' ? 1 : 0);

// The map, unrolled as far as u (0..1 of its width) from its left edge, the rest still in the roll: a point s metres along it.
const ROLL = 0.031;
const MUG = 0.25; // his mug's turn: the footprint on it to us
export function unrolled(s, width, u, out) {
  const flat = u * width;
  if (s <= flat) return Object.assign(out, { x: s, y: 0.002 });
  const a = (s - flat) / ROLL;
  const r = ROLL * (1 - 0.012 * a);
  return Object.assign(out, { x: flat + Math.sin(a) * r, y: 0.002 + ROLL - Math.cos(a) * r });
}

// Somebody tall, a long way off and out of focus.
function tallShape() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext?.('2d');
  if (g?.createRadialGradient) {
    const blob = (x, y, rx, ry, a) => {
      g.save();
      g.translate(x, y);
      g.scale(rx, ry);
      const k = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      k.addColorStop(0, `rgba(34,25,17,${a})`);
      k.addColorStop(0.62, `rgba(34,25,17,${a * 0.9})`);
      k.addColorStop(1, 'rgba(34,25,17,0)');
      g.fillStyle = k;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    };
    blob(64, 34, 17, 22, 1); // the head, low between the shoulders
    blob(64, 82, 37, 46, 1);
    blob(64, 122, 30, 48, 1);
    blob(32, 108, 13, 56, 0.95); // the arms, to the knee
    blob(96, 110, 13, 56, 0.95);
    blob(50, 196, 17, 58, 1);
    blob(79, 196, 17, 58, 1);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// The farmhouse's table with nothing on it but its cloth: what stands on it is left out of this copy of the room.
function clearTable(geometry) {
  const p = geometry.attributes.position;
  const on = (i) => p.getY(i) > 0.867 && p.getY(i) < 1.3 && Math.abs(p.getX(i) - 4.9) < 0.86 && Math.abs(p.getZ(i) - 4.7) < 0.55;
  const index = geometry.index.array;
  const keep = [];
  for (let i = 0; i < index.length; i += 3) if (!(on(index[i]) && on(index[i + 1]) && on(index[i + 2]))) keep.push(index[i], index[i + 1], index[i + 2]);
  geometry.setIndex(keep);
}

export const buildBigfootFilm = (spec) => filmGroup(FILES, (group) => assemble(group, spec));

function assemble(group, spec) {
  const { cues, talk = {} } = spec;
  const trash = [];
  const own = (x) => (trash.push(x), x);
  const set = buildRoom('bigfoot', { pivots: 'own', soft: null });
  const { meshes, header } = set;
  const house = buildRoom('farmhouse', { soft: null });
  const [kx, kz, top] = header.counter;
  // The shop's paint is the game's own, made for the dark: lit up here. A little warm, from the front and the left; daylight
  // from the window behind.
  const day = [{ at: [-0.4, 0.7, 0.8], tone: [0.52, 0.48, 0.4] }, { at: [0.6, 0.3, -0.7], tone: [0.1, 0.14, 0.18] }];
  const shop = own(filmPaint({ map: set.material.map, vertexColors: true, low: [1.12, 1.08, 1.0], lamps: day.map((l) => ({ ...l, tone: l.tone.map((v) => v * 1.9) })) }));
  const open = own(filmPaint({ map: set.material.map, vertexColors: true, low: [0.62, 0.68, 0.78], lamps: [{ at: [-0.5, 0.75, 0.55], tone: [0.56, 0.5, 0.38] }] }));
  const lamplight = [{ at: [-0.1, 0.8, 0.75], tone: [0.92, 0.7, 0.42] }];
  const night = own(filmPaint({ map: house.material.map, vertexColors: true, low: [0.72, 0.62, 0.5], lamps: [{ at: [0, 0.6, 1], tone: [0.55, 0.42, 0.26] }] }));
  group.add(set.group);
  for (const [name, m] of Object.entries(meshes)) {
    m.castShadow = m.receiveShadow = false;
    m.frustumCulled = false;
    if (name === 'outside') m.material = open;
    else if (name !== 'glow') m.material = shop;
  }
  const { pot, mic, map, mine, crew1, crew2, crew3, outside, room, glow } = meshes;
  const crew = [crew1, crew2, crew3];
  const crewAt = crew.map((m) => m.position.clone());
  // The kitchen, turned to face us: he sits at the table's far side with the window behind him.
  const kitchen = new THREE.Group();
  kitchen.rotation.y = Math.PI;
  kitchen.position.set(HOME + 5.0, -0.104, 5.5);
  kitchen.add(house.group);
  group.add(kitchen);
  for (const [name, m] of Object.entries(house.meshes)) {
    m.castShadow = m.receiveShadow = false;
    m.frustumCulled = false;
    if (name === 'pane') m.material.color.set(0x1c2836);
    else if (name === 'journal' || name === 'dial') m.visible = false; // (hers, and later)
    else if (!name.startsWith('glow')) m.material = night;
  }

  clearTable(house.meshes.room.geometry); // (that supper's years off)
  const dark = new THREE.Mesh(own(new THREE.PlaneGeometry(3.4, 1.0)), own(new THREE.MeshBasicMaterial({ color: 0x0a0906, fog: false }))); // behind the cupboards' doors
  dark.position.set(HOME + 1.4, 0.45, -2.88);
  group.add(dark);

  const person = (id, looks) => {
    const body = buildPerson(id, { height: config.people[id].height });
    const make = (paint) => own(filmPaint({ map: body.map, person: body, ...paint }));
    const mats = Object.fromEntries(Object.entries(looks).map(([k, v]) => [k, make(v)]));
    const who = new FilmActor(body, Object.values(mats)[0], group);
    who.paint = (k) => (who.mesh.material = mats[k]);
    return who;
  };
  const indoors = { low: [0.6, 0.58, 0.56], lamps: day };
  const outdoors = { low: [0.66, 0.68, 0.74], lamps: [{ at: [-0.5, 0.75, 0.55], tone: [0.55, 0.5, 0.4] }] };
  const earl = person('earl', { in: indoors, night: { low: [0.3, 0.25, 0.2], lamps: lamplight } });
  const host = person('mystery', { in: indoors, out: outdoors });

  // The map: its sheet by itself, bent every frame it moves.
  const sheet = own(filmPaint({ map: set.material.map, vertexColors: true, low: [1.2, 1.14, 1.02], lamps: day.map((l) => ({ ...l, tone: l.tone.map((v) => v * 1.2) })), back: [0.5, 0.46, 0.36] }));
  map.material = sheet;
  map.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(map.geometry.attributes.position.count * 3), 3)); // (worked out again as it bends)
  const flat = map.geometry.attributes.position.array.slice();
  let lowX = Infinity;
  let highX = -Infinity;
  for (let i = 0; i < flat.length; i += 3) {
    lowX = Math.min(lowX, flat[i]);
    highX = Math.max(highX, flat[i]);
  }
  const wide = highX - lowX;
  const bent = { x: 0, y: 0 };
  let lastU = -1;
  const roll = (u) => {
    if (u === lastU) return;
    lastU = u;
    const p = map.geometry.attributes.position;
    for (let i = 0; i < flat.length; i += 3) {
      unrolled(flat[i] - lowX, wide, u, bent);
      p.array[i] = bent.x + lowX;
      p.array[i + 1] = bent.y;
    }
    p.needsUpdate = true;
    map.geometry.computeVertexNormals();
  };

  const shape = new THREE.Mesh(own(new THREE.PlaneGeometry(1.06, 2.12).translate(0, 1.06, 0)), own(new THREE.MeshBasicMaterial({ map: own(tallShape()), transparent: true, depthWrite: false, fog: false, opacity: 0.86 })));
  shape.position.set(6.3, 0.42, -8.7);
  const stream = new THREE.Mesh(own(new THREE.CylinderGeometry(0.0035, 0.0026, 1, 8).translate(0, -0.5, 0)), own(new THREE.MeshBasicMaterial({ color: 0x2a140a, fog: false })));
  group.add(shape, stream);

  // Somebody's face at time t: talking, blinking, small nods on the words.
  const alive = (who, t, spans, seed) => {
    const { shut, open: mouth } = who.mesh.material.userData.face;
    shut.value = blinkAt(t, seed);
    mouth.value = mouthAt(t, spans, seed);
    const k = talkingAt(t, spans);
    return {
      nod: k * (0.05 * Math.max(0, Math.sin(t * 2.3 + seed) * 0.6 + Math.sin(t * 3.9 + seed * 2) * 0.4) + 0.012 * Math.sin(t * 6.1)),
      turn: k * 0.05 * Math.sin(t * 1.1 + seed),
      tilt: k * 0.035 * Math.sin(t * 0.8 + seed * 2),
      breath: Math.sin(t * 1.4 + seed) * 0.007,
    };
  };
  const up = new THREE.Vector3(0, 1, 0);
  const tmp = new THREE.Vector3();
  // The microphone, from a hand (at h) toward a mouth (at m).
  const holdMic = (who, side, h, m, pole) => {
    tmp.set(m[0] - h[0], m[1] - h[1], m[2] - h[2]).normalize();
    who.hold(side, ...h, tmp.toArray(), pole, 0.022);
    who.fist(side, mic.position, 0.022);
    mic.quaternion.setFromUnitVectors(up, tmp);
    mic.visible = true;
  };

  const EX = 0.45; // Earl, behind the counter
  const EZ = kz - 0.55;
  const HX = -0.42; // the host, come round behind it with him
  const HZ = kz - 0.62;

  return {
    film,
    dispose: () => {
      set.dispose();
      house.dispose();
      for (const p of [earl, host]) p.mesh.skeleton.dispose();
      trash.forEach((x) => x.dispose());
    },
  };

  function film(t) {
    const shot = shotAt(t, cues);
    const counter = ['pour', 'two', 'close', 'laugh', 'empty', 'map'].includes(shot);
    group.visible = shot !== 'title' && shot !== 'credits' && shot !== 'over';
    if (!group.visible) return;
    outside.visible = shot === 'front' || shot === 'sign';
    room.visible = counter || shot === 'mugs';
    glow.visible = counter;
    kitchen.visible = dark.visible = shot === 'home';
    for (const m of [pot, mic, map, mine, shape, stream]) m.visible = false;
    crew.forEach((m, i) => {
      m.visible = counter;
      m.position.copy(crewAt[i]);
    });
    earl.mesh.visible = host.mesh.visible = false;
    if (counter) atCounter(t, shot);
    else if (shot === 'sign') bySign(t);
    else if (shot === 'home') atHome(t);
  }

  function atCounter(t, shot) {
    // Who has the microphone: whoever's talking.
    earl.paint('in');
    host.paint('in');
    const e = alive(earl, t, talk.earl, 1);
    const h = alive(host, t, talk.host, 5);
    earl.stand(EX, 0, EZ, -0.12);
    earl.set('spine', 0.05 + e.breath, 0, 0);
    if (shot !== 'pour') pot.visible = true;
    pot.position.set(1.13 - 0.115, top + 0.05 + 0.09, kz - 0.09);
    pot.rotation.set(0, 0, 0);
    if (shot === 'pour') {
      // Three mugs for the crew. He fills the second, then the third, and looks up to say it's on the house.
      const two = cues.coffee - 0.5;
      const over = ease(t, two, two + 0.9);
      const at = lerp(crewAt[1].x, crewAt[2].x, over);
      const lift = Math.sin(over * Math.PI) * 0.03;
      const done = ease(t, cues.house + 0.3, cues.house + 1.0);
      const tilt = lerp(0.86, 0.45, Math.sin(over * Math.PI)) * (1 - done);
      const px = at - 0.197 * Math.cos(tilt) - 0.075 * Math.sin(tilt);
      const py = top + 0.135 + lift + 0.197 * Math.sin(tilt) - 0.082 * Math.cos(tilt) + 0.05 * done;
      const pz = crewAt[1].z;
      pot.visible = true;
      pot.position.set(px, py, pz);
      pot.rotation.z = -tilt;
      earl.set('spine', 0.17 + e.breath, 0.05, 0);
      const look = ease(t, cues.coffee - 0.35, cues.coffee + 0.05);
      earl.set('neck', 0.12 * (1 - look));
      earl.set('head', lerp(0.30, -0.10, look) + e.nod, -0.05 * look + e.turn, 0.03 + e.tilt);
      earl.hold('R', px, py + 0.01, pz, [Math.sin(tilt), Math.cos(tilt), 0], [-1, -0.5, -0.4], 0.016);
      earl.reach('L', EX + 0.34, top + 0.055, kz - 0.22, [1, -0.6, -0.4]);
      earl.hand('L', [-0.15, -0.1, 1], [0, -1, 0]);
      const pour = tilt > 0.62 ? 1 : 0;
      stream.visible = pour > 0;
      stream.position.set(at + 0.004, top + 0.137 + lift, pz);
      stream.scale.y = 0.075 + lift;
      return;
    }
    if (shot === 'map') return withMap(t, e);
    // The interview.
    const mild = 0.10 + e.breath;
    earl.set('spine', mild, 0, 0);
    earl.set('neck', 0, -0.06, 0);
    const toHost = talkingAt(t, talk.host) * (1 - talkingAt(t, talk.earl));
    earl.set('head', -0.04 + e.nod, lerp(-0.12, -0.42, toHost) + e.turn, e.tilt);
    earl.reach('R', EX - 0.21, top + 0.055, kz - 0.20, [-1, -0.6, -0.5]);
    earl.hand('R', [0.55, -0.1, 0.8], [0, -1, 0]);
    earl.reach('L', EX + 0.17, top + 0.065, kz - 0.18, [1, -0.6, -0.5]);
    earl.hand('L', [-0.85, -0.05, 0.5], [0, -1, 0]);

    host.stand(HX, 0, HZ, 0.50);
    const ask = talkingAt(t, talk.host, 0.3);
    // "(laughs)": his head goes back, and his shoulders.
    const ha = ease(t, cues.laugh, cues.laugh + 0.25) * (1 - ease(t, cues.okay - 0.25, cues.okay + 0.1));
    const shake = ha * Math.sin(t * 27) * 0.025;
    host.set('spine', 0.04 + h.breath - 0.12 * ha + shake, 0, 0);
    host.set('neck', -0.20 * ha + shake, 0.10 * (1 - ask), 0);
    host.set('head', -0.30 * ha + h.nod, lerp(0.42, -0.34, ask) + h.turn, 0.05 + h.tilt);
    if (ha > 0.05) {
      const face = host.mesh.material.userData.face;
      face.open.value = ha * (0.85 + 0.15 * Math.sin(t * 27));
      face.shut.value = Math.max(face.shut.value, 0.85 * ha);
    }
    const k = 1 - ask;
    const between = (a, b) => a.map((v, i) => lerp(v, b[i], k));
    holdMic(host, 'L', between([HX + 0.13, 1.24 + shake * 0.4, HZ + 0.31], [EX - 0.40, 1.30, EZ + 0.30]), between([HX + 0.07, 1.54, HZ + 0.24], [EX - 0.10, 1.53, EZ + 0.22]), [0.3, -1, -0.2]);
    host.reach('R', HX - 0.24, top + 0.055, kz - 0.24, [-1, -0.5, -0.5]);
    host.hand('R', [0.2, -0.1, 1], [0, -1, 0]);
    // And out of the window...
    shape.visible = shapeAt(t, cues) > 0;
    shape.rotation.z = 0.012 * Math.sin(t * 0.7);
  }

  function withMap(t, e) {
    // He unrolls it, left to right, sets a mug on its corner, and puts his finger on the place.
    const cx = 0.42;
    const cz = kz + 0.02;
    const left = cx - wide / 2;
    const u = lerp(0.24, 1, ease(t, cues.sure + 0.5, cues.sure + 2.1));
    roll(u);
    map.visible = true;
    map.position.set(cx, top, cz);
    crew.forEach((m, i) => m.position.set([left + 0.055, -0.36, -0.52][i], i === 0 ? top + 0.004 : top, [cz - 0.20, cz - 0.04, cz + 0.1][i]));
    const point = ease(t, cues.see + 0.2, cues.see + 1.0);
    const stay = ease(t, cues.stays, cues.stays + 0.4);
    const lookUp = ease(t, cues.see - 0.1, cues.see + 0.4) * (1 - ease(t, cues.see + 1.3, cues.see + 1.8)) + ease(t, cues.end7 - 1.2, cues.end7 - 0.6);
    earl.set('spine', 0.24 + 0.06 * point + e.breath, 0, 0);
    earl.set('neck', 0.10 * (1 - lookUp), 0, 0);
    earl.set('head', lerp(0.32, -0.16, lookUp) + e.nod, -0.06 * lookUp + e.turn, e.tilt);
    const rx = left + u * wide;
    // His left hand sends the roll across; then it holds the far edge down.
    earl.reach('L', Math.min(rx + 0.02, EX + 0.44), top + 0.10 - 0.035 * ease(u, 0.9, 1), cz - 0.17, [1, -0.5, -0.5]);
    earl.hand('L', [-0.25, -0.35, 0.9], [-0.2, -0.95, 0]);
    // The right, on its near corner; then on the end of the old road (prints.py earls_map: 0.415 across, 0.235 down).
    const tap = stay * Math.max(0, Math.sin((t - cues.stays) * 7)) * 0.018 * (1 - ease(t, cues.stays + 1.0, cues.stays + 1.6));
    const mx = left + 0.415 * wide;
    const mz = cz + (0.235 - 0.5) * 0.62;
    earl.reach('R', lerp(left + 0.16, mx - 0.075, point), lerp(top + 0.06, top + 0.105 + tap, point), lerp(cz - 0.20, mz - 0.135, point), [-1, -0.4, -0.5]);
    earl.hand('R', [lerp(0.1, 0.42, point), lerp(-0.1, -0.52, point), 0.85], [0.1, -1, 0]);
  }

  function bySign(t) {
    const x = header.road - 0.62;
    host.paint('out');
    const h = alive(host, t, talk.host, 5);
    host.stand(x, 0, -0.35, 0.16);
    host.set('spine', 0.02 + h.breath);
    // He looks into the mug on "good coffee"; then he lifts it to us.
    const into = ease(t, cues.good - 0.9, cues.good - 0.4) * (1 - ease(t, cues.good + 0.5, cues.good + 0.9));
    const bye = ease(t, cues.night, cues.night + 0.4);
    host.set('neck', 0.10 * into, 0.05 * into);
    host.set('head', 0.24 * into + h.nod - 0.04 * bye, -0.12 + 0.22 * into + h.turn, 0.04 + h.tilt);
    holdMic(host, 'L', [x + 0.10, 1.25, -0.02], [x + 0.04, 1.56, -0.12], [0.6, -1, -0.1]);
    const mx = x - 0.24;
    const my = lerp(1.10, 1.34, Math.max(0.55 * into, bye));
    const mz = lerp(-0.02, 0.10, bye);
    host.hold('R', mx, my, mz, [0, 1, 0], [-0.8, -1, -0.2], 0.045);
    mine.visible = true;
    mine.position.set(mx, my - 0.045, mz);
    mine.rotation.set(0, MUG, 0);
  }

  function atHome(t) {
    // His own kitchen, at night. He's set the camera going, and he sits back from it.
    earl.paint('night');
    const e = alive(earl, t, talk.earl, 1);
    const back = ease(t, cues.tape + 0.25, cues.tape + 1.35);
    const to = ease(t, cues.window, cues.window + 1.1); // he's stopped; he looks out
    const lift = ease(t, cues.lift, cues.lift + 1.2);
    earl.sit(HOME + 0.07, 0.46, 0.0, 0);
    earl.set('spine', lerp(0.42, 0.06, back) + e.breath, 0.34 * to, 0);
    earl.set('chest', 0, 0.26 * to, 0);
    earl.set('neck', 0.04, 0.44 * to, 0);
    // (Now and then his eyes drop to the mug in his hands.)
    const down = Math.max(0, Math.sin(t * 0.55 + 1.2)) ** 3 * (1 - to) * back;
    earl.set('head', lerp(0.10, 0, back) + 0.20 * down + e.nod - 0.05 * lift, 0.66 * to + e.turn * (1 - to), e.tilt * (1 - to) + 0.03);
    const out = ease(lift, 0, 0.7); // (out from him first, then up)
    const mx = lerp(HOME + 0.02, HOME + 0.40, out);
    const my = lerp(0.80, 1.09, lift);
    const mz = lerp(0.40, 0.06, lift);
    const near = 1 - back;
    const rest = ease(lift, 0, 0.35);
    earl.hold('L', mx, my + 0.045, mz, [0, 1, 0], [1, -0.7, -0.3], 0.045);
    earl.reach('R', lerp(lerp(HOME - 0.11, HOME - 0.16, rest), HOME + 0.08, near), lerp(lerp(0.82, 0.80, rest), 1.02, near), lerp(lerp(0.35, 0.28, rest), 0.60, near), [-1, -0.7, -0.3]);
    earl.hand('R', [lerp(0.75, 0.1, near), 0.05, 0.7], [lerp(0.7, 0, near), lerp(-0.2, -1, near), -0.6]);
    mine.visible = true;
    mine.position.set(mx, my, mz);
    mine.rotation.set(0, MUG + 0.6 * lift, 0);
  }
}
