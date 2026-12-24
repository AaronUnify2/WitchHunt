// Captain Porchlight (Dec 24; Aaron's idea, song and picks, docs/MEDIA_PLAN.md): a felt puppet show on the comms room's
// monitors, in a cutscene (the actor kind 'porchlight'). The song's about what to do when the dead come home. The
// pictures are an old episode about brushing your teeth, and nothing in them knows it.
//
//  - The stage and everyone on it are made ahead of time (tools/rooms/porchlight.py, public/rooms/porchlight.*), each
//    part that moves its own piece; this hangs them on each other and works them. Its frame: x right, y up from the top of
//    the rail they stand behind, z toward the camera.
//  - Everything's worked out from the film's own time (the song's, in seconds) and the cues (the actor's `cues`: when each
//    line begins, Aaron's timestamps), so it can be run to any moment, and retimed by changing them.
//  - What's wrong with it: the mouths flap to a beat of their own; the light in the Captain's cap comes on when he talks,
//    never quite with the words; the first shot comes back at the end. And the smallest one, at the back: its eyes are
//    wet, there are no rods to it, it doesn't sway with the others, and it blinks. Nobody says so.

import * as THREE from 'three';
import { buildRoom, dropRoom, wantRoom, whenRoom } from './rooms.js';

const ID = 'porchlight';
export const FRIENDS = ['moth', 'owl', 'possum'];
const CAST = ['cap', 'dog', 'gran', 'dad', ...FRIENDS, 'lil'];
// Who hangs from what (the rest hang from their own body).
const PARENT = { capJaw: 'capHead', capBulb: 'capHead', capForeR: 'capArmR', capForeL: 'capArmL', dogJaw: 'dogHead', granJaw: 'granHead', granTop: 'granArm', granLow: 'granArm', dadJaw: 'dadHead', dadFore: 'dadArm', mothJaw: 'mothHead', owlJaw: 'owlHead', possumJaw: 'possumHead' };

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
const lerp = (a, b, k) => a + (b - a) * k;
const TAU = Math.PI * 2;
// A hand inside a puppet's never still: a slow, small, uneven sway.
const drift = (t, s) => 0.5 * Math.sin(t * 1.7 + s * 5.1) + 0.32 * Math.sin(t * 2.9 + s * 2.3) + 0.18 * Math.sin(t * 5.3 + s);
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};
// A mouth: open and shut at `rate` a second, each time by a different amount, whatever's being sung.
export function flap(t, rate, seed = 0) {
  const n = Math.floor(t * rate);
  return Math.sin(Math.PI * (t * rate - n)) ** 0.7 * (0.45 + 0.55 * hash(n + seed * 17));
}

// Which part of the show time t is in, and how far into it: [name, seconds]. (hello: the title and the Captain.)
export const PARTS = ['hello', 'captain', 'dogs', 'bed', 'grandma', 'lights', 'count', 'daddy', 'leave', 'child', 'good'];
export function partAt(t, cues) {
  let at = 'title';
  let from = 0;
  for (const p of PARTS) if (t >= cues[p]) [at, from] = [p, cues[p]];
  return [at, t - from];
}

// The last shot is the first one again: his wave, then the tape jumps back and it's played again, and stops.
const REPEAT = 1.35;
export function repeatAt(s, cues) {
  return cues.hello + 0.55 + (s < REPEAT ? s : Math.min(s - REPEAT, 1.7));
}

// How open the little one's eyes are, s seconds into the child's line's last shot: it looks, it blinks, it looks.
export function blinkAt(s) {
  const b = Math.abs(s - 1.05);
  return 1 - ease(1 - clamp((b - 0.05) / 0.11));
}

// The show's own light: one warm key from the front and above, a little from everywhere, falling off toward the sides.
// wet: skin and eyes, with a shine on them (felt has none).
function showMaterial(map, light, wet = 0) {
  const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShowN;\nvarying vec3 vShowP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShowN = mat3( modelMatrix ) * normal;\nvShowP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShowN;\nvarying vec3 vShowP;\nuniform vec3 uTint;\nuniform float uKey;\nuniform vec3 uMid;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 sn = normalize( vShowN );
        vec3 sl = normalize( vec3( -0.42, 0.62, 0.66 ) );
        vec2 so = ( vShowP.xy - uMid.xy ) / vec2( 1.5, 1.2 );
        float pool = 1.0 - 0.45 * smoothstep( 0.35, 1.3, length( so ) );
        float sk = max( 0.0, dot( sn, sl ) );
        vec3 lit = vec3( 0.40, 0.40, 0.44 ) + vec3( 0.86, 0.80, 0.68 ) * sk + vec3( 0.10, 0.11, 0.16 ) * max( 0.0, sn.x );
        diffuseColor.rgb *= lit * pool * uKey * uTint;
        ${wet ? `vec3 sv = normalize( cameraPosition - vShowP );
        float sh = pow( max( 0.0, dot( sn, normalize( sl + sv ) ) ), ${wet > 1 ? '140.0' : '26.0'} );
        diffuseColor.rgb += vec3( 1.0, 0.94, 0.84 ) * sh * ${wet > 1 ? '1.5' : '0.22'} * uKey * uTint;` : ''}`,
      );
  };
  m.customProgramCacheKey = () => `porchlight${wet}`;
  return m;
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const Q = new THREE.Quaternion();
const M = new THREE.Matrix4();

// An arm in two pieces, its hand put at a point (in its puppet's own frame): the elbow goes out and down.
class Arm {
  constructor(body, upper, fore, hand) {
    this.upper = upper;
    this.fore = fore;
    this.shoulder = upper.position.clone();
    this.toElbow = fore.position.clone();
    this.toHand = hand.clone();
    this.hand = new THREE.Vector3();
    this.side = Math.sign(this.shoulder.x - body.x) || 1;
  }

  reach(x, y, z) {
    const a = this.toElbow.length();
    const b = this.toHand.length();
    const line = A.set(x, y, z).sub(this.shoulder);
    const far = clamp(line.length(), Math.abs(a - b) + 0.004, a + b - 0.002);
    line.normalize();
    this.hand.copy(this.shoulder).addScaledVector(line, far);
    const along = (a * a - b * b + far * far) / (2 * far);
    const out = Math.sqrt(Math.max(0, a * a - along * along));
    const pole = B.set(this.side * 0.8, -1, -0.25);
    pole.addScaledVector(line, -pole.dot(line)).normalize();
    const elbow = C.copy(line).multiplyScalar(along).addScaledVector(pole, out); // from the shoulder
    this.upper.quaternion.setFromUnitVectors(A.copy(this.toElbow).normalize(), B.copy(elbow).normalize());
    A.copy(this.hand).sub(this.shoulder).sub(elbow).normalize();
    Q.setFromUnitVectors(B.copy(this.toHand).normalize(), A);
    this.fore.quaternion.copy(this.upper.quaternion).invert().multiply(Q);
  }
}

// A hand's place, from the pivot its piece turns about: the middle of what's farthest from it.
function handOf(geometry) {
  const p = geometry.attributes.position;
  let far = 0;
  for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
  const sum = new THREE.Vector3();
  let n = 0;
  for (let i = 0; i < p.count; i++) {
    A.fromBufferAttribute(p, i);
    if (A.length() < far * 0.72) continue;
    sum.add(A);
    n++;
  }
  return sum.divideScalar(n || 1);
}

export function buildPorchlightFilm(spec = {}) {
  const cues = spec.cues;
  const group = new THREE.Group();
  group.name = 'porchlight';
  const film = { ready: false, t: 0 };
  let show = null;
  let gone = false;
  wantRoom(ID);
  whenRoom(ID, () => {
    if (gone) return;
    show = assemble(group);
    film.ready = true;
    film.show = show;
    play(show, film.t, cues);
  });
  group.userData.film = (t) => {
    film.t = t;
    if (show) play(show, t, cues);
  };
  group.userData.porchlight = film;
  group.userData.dispose = () => {
    gone = true;
    show?.dispose();
    dropRoom(ID);
  };
  return group;
}

// The pieces hung on each other: { root: { cap, dog, ... }, part: { capHead, ... }, arm, rods, brush, light, dispose }.
function assemble(group) {
  const room = buildRoom(ID, { pivots: 'own', soft: null });
  const pivots = room.header.pivots;
  const light = { uTint: { value: new THREE.Color(1, 1, 1) }, uKey: { value: 1 }, uMid: { value: new THREE.Vector3() } };
  const map = room.material.map;
  const felt = showMaterial(map, light);
  const skin = showMaterial(map, light, 1);
  const eye = showMaterial(map, light, 2);
  const part = room.meshes;
  const lamp = part.glow.material;
  for (const [name, m] of Object.entries(part)) {
    m.castShadow = m.receiveShadow = false;
    if (name !== 'glow') m.material = name.startsWith('lilEye') ? eye : name.startsWith('lil') ? skin : felt;
  }
  const bulb = new THREE.MeshBasicMaterial({ map, fog: false });
  part.capBulb.material = bulb;
  const root = {};
  for (const who of CAST) {
    const base = pivots[`${who}Body`];
    const g = new THREE.Group();
    g.name = who;
    g.position.set(...base);
    g.userData.at = g.position.clone();
    root[who] = g;
    group.add(g);
    for (const [name, m] of Object.entries(part)) {
      if (!name.startsWith(who) || !pivots[name]) continue;
      const up = PARENT[name];
      const from = up ? pivots[up] : base;
      m.position.set(pivots[name][0] - from[0], pivots[name][1] - from[1], pivots[name][2] - from[2]);
      (up ? part[up] : g).add(m);
    }
  }
  for (const m of Object.values(part)) if (!m.parent || m.parent === room.group) group.add(m);
  const arm = {
    capR: new Arm(root.cap.userData.at, part.capArmR, part.capForeR, handOf(part.capForeR.geometry)),
    capL: new Arm(root.cap.userData.at, part.capArmL, part.capForeL, handOf(part.capForeL.geometry)),
    dad: new Arm(new THREE.Vector3(), part.dadArm, part.dadFore, handOf(part.dadFore.geometry)),
  };
  // The rods, from a hand down out of sight. The little one's got none.
  const rodGeometry = new THREE.CylinderGeometry(0.0032, 0.0032, 1, 6).translate(0, -0.5, 0);
  const rodMaterial = new THREE.MeshBasicMaterial({ color: 0x0c0c0e, fog: false });
  const rods = {};
  for (const [name, who] of [['capR', 'cap'], ['capL', 'cap'], ['dad', 'dad']]) {
    rods[name] = new THREE.Mesh(rodGeometry, rodMaterial);
    root[who].add(rods[name]);
  }
  const more = part.more.position.clone();
  const teeth = Array.from({ length: 10 }, (_, i) => ({ m: part[`t${i + 1}`], y: part[`t${i + 1}`].position.y, up: i < 5 ? 1 : -1 }));
  return {
    root,
    part,
    arm,
    rods,
    teeth,
    more,
    light,
    lamp,
    bulb,
    dispose() {
      for (const m of [felt, skin, eye, bulb, rodMaterial]) m.dispose();
      rodGeometry.dispose();
      for (const m of Object.values(part)) m.removeFromParent();
      room.dispose();
    },
  };
}

// ---- working them ---------------------------------------------------------------------------------------------------

const DOOR_SHUT = 0;

function put(root, { x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0 } = {}) {
  root.position.copy(root.userData.at);
  root.position.x += x;
  root.position.y += y;
  root.position.z += z;
  root.rotation.set(pitch, yaw, roll);
}

function rod(mesh, hand) {
  mesh.position.copy(hand);
  A.set(-hand.x * 0.12, 0.7, 0.02).normalize();
  mesh.quaternion.setFromUnitVectors(B.set(0, 1, 0), A);
}

// The toothbrush: its grip at a point on the stage, its bristles toward another, which way they face.
function holdBrush(mesh, grip, dir, face, up = 0.12) {
  const y = A.copy(dir).normalize();
  const z = B.copy(face).addScaledVector(y, -face.dot(y)).normalize();
  const x = C.crossVectors(y, z);
  mesh.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z));
  mesh.position.copy(grip).addScaledVector(y, -up);
}

const grip = new THREE.Vector3();
const dir = new THREE.Vector3();
const face = new THREE.Vector3();

// His cap's light: on when he talks, off when he stops, and always a little out.
function talkLight(t, talking) {
  if (!talking) return 0.06;
  return 0.35 + 0.65 * (hash(Math.floor(t * 3.4) + 3) > 0.34 ? 1 : 0.1);
}

export function play(s, t, cues) {
  const { root, part, arm, rods, light, lamp, bulb } = s;
  let [now, into] = partAt(t, cues);
  const last = now === 'good';
  let first = true;
  // The first shot again: everything as it was then, but what isn't.
  if (last) {
    first = into < REPEAT;
    t = repeatAt(into, cues);
    now = 'hello';
    into = t - cues.hello;
  }
  const j = t; // (the drift's clock)
  const show = (...who) => {
    for (const k of CAST) root[k].visible = who.includes(k);
  };
  for (const k of CAST) put(root[k]);
  for (const k of ['cap', 'dog', 'gran', 'dad', ...FRIENDS]) {
    part[`${k}Head`].rotation.set(0, 0, 0);
    part[`${k}Jaw`].rotation.set(0, 0, 0);
  }
  const jaw = (k, open) => part[`${k}Jaw`].rotation.set(open * 0.42, 0, 0);
  const head = (k, pitch, yaw, roll) => part[`${k}Head`].rotation.set(pitch, yaw, roll);
  part.brush.visible = false;
  part.door.rotation.y = DOOR_SHUT;
  let key = 1;
  let red = 0;
  let glow = 1;
  let talk = 0;
  let cap = null; // [right hand, left hand] in his own frame
  const film = [0, 0.3]; // where the light's pooled
  const lids = { open: 1 };

  // The friends at the back, each to their own time.
  const sway = (k, i, amount = 1) => {
    put(root[k], { x: 0.012 * drift(j, i + 2), y: 0.012 * Math.sin(j * (2.6 + 0.35 * i) + i * 2) * amount, roll: 0.07 * Math.sin(j * (1.9 + 0.3 * i) + i) * amount, yaw: 0.1 * drift(j * 0.7, i + 6) });
    head(k, 0.05 * drift(j, i), 0.12 * drift(j * 0.8, i + 3), 0.05 * drift(j, i + 9));
  };

  if (now === 'title' || now === 'hello') {
    show('cap', ...FRIENDS, ...(last ? [] : ['lil']));
    FRIENDS.forEach((k, i) => {
      sway(k, i);
      if (now === 'hello') jaw(k, flap(t + i * 0.21, 3.1 + i * 0.4, i));
    });
    // Up he pops, a little too far; and waves.
    const u = now === 'title' ? t - cues.hello + 0.45 : into + 0.45;
    const up = u <= 0 ? 0 : 1 - Math.exp(-7 * u) * Math.cos(9 * u);
    put(root.cap, { y: -0.72 * (1 - up), x: 0.01 * drift(j, 1), roll: 0.05 * drift(j, 2), yaw: 0.08 * drift(j * 0.8, 3) });
    const wave = Math.sin(TAU * 1.9 * u) * clamp((u - 0.7) * 2);
    cap = [[-0.235 + 0.055 * wave, 0.335 - 0.012 * Math.abs(wave), 0.10], [0.205, 0.175 + 0.012 * drift(j, 4), 0.125]];
    head('cap', 0.04 * drift(j, 5), 0.10 * drift(j, 7), 0.07 * wave);
    talk = last ? (first ? 1 : 0) : into > 0 && into < 1.1 ? 1 : 0; // (the second time, it's only the voice)
    if (up > 0.5) brushUp();
    if (last) {
      part.door.rotation.y = -0.34; // the door behind him, open a crack
      key = 0.92;
    }
  } else if (now === 'captain') {
    show('cap', ...FRIENDS, 'lil');
    FRIENDS.forEach((k, i) => sway(k, i));
    put(root.cap, { y: 0.008 * Math.sin(j * 5.2), roll: 0.05 * drift(j, 2), yaw: 0.12 * drift(j * 0.8, 3) });
    // A hand to his cap, to show us its light.
    const salute = ease(into * 2.2) - ease((into - 2.1) * 2.5);
    cap = [[lerp(-0.21, -0.125, salute), lerp(0.19, 0.42, salute), lerp(0.13, 0.13, salute)], [0.205, 0.175 + 0.012 * drift(j, 4), 0.125]];
    head('cap', 0.05 * drift(j, 5) - 0.06 * salute, 0.12 * drift(j, 7), -0.09 * salute + 0.03 * drift(j, 8));
    talk = into > -0.1 && into < 1.6 ? 1 : 0;
    brushUp();
  } else if (now === 'dogs') {
    // He brushes the dog's teeth. Halfway through the line his mouth stops; the brush goes on.
    show('cap', 'dog');
    red = ease((t - cues.red) / 0.9);
    glow = 1;
    const scrub = Math.sin(TAU * 2.7 * into);
    put(root.dog, { roll: 0.03 * drift(j, 11), yaw: -0.16, y: 0.006 * drift(j, 12) });
    head('dog', -0.10 + 0.02 * scrub, -0.10 + 0.05 * scrub, 0.05 * drift(j, 13));
    // ("When the dogs go quiet": its jaw goes till then.)
    jaw('dog', t < cues.quiet ? 0.25 + 0.75 * flap(t, 4.6, 5) : 0.32);
    put(root.cap, { yaw: 0.30, roll: -0.05 + 0.02 * scrub, y: 0.004 * scrub });
    talk = into < (cues.bed - cues.dogs) * 0.45 ? 1 : 0;
    head('cap', 0.06, 0.22 + 0.05 * drift(j, 7), 0.05 * drift(j, 5));
    // The brush lies across from his hands to its mouth. (On the stage; his hands follow it.)
    const mouth = face.set(0.425 + 0.055 * scrub, 0.205 + 0.010 * Math.sin(TAU * 1.35 * into), 0.232);
    grip.set(-0.085 + 0.055 * scrub, 0.165, 0.285);
    dir.copy(mouth).sub(grip).normalize();
    holdBrush(part.brush, grip, dir, face.set(0, 0.1, -1), 0.10);
    part.brush.visible = true;
    const hold = (along) => {
      A.copy(grip).addScaledVector(dir, along);
      return root.cap.worldToLocal(root.cap.parent.localToWorld(A)).toArray();
    };
    root.cap.updateWorldMatrix(true, false);
    cap = [hold(-0.01), hold(0.21)];
  } else if (now === 'bed') {
    // In they come: down out of sight, one after another. The smallest stays where it is.
    show('cap', ...FRIENDS, 'lil');
    red = 1;
    FRIENDS.forEach((k, i) => {
      sway(k, i);
      const down = ease((into - 0.75 - i * 0.42) / 0.24);
      root[k].position.y -= 0.5 * down;
      jaw(k, flap(t + i * 0.3, 3.4, i) * (1 - down));
    });
    put(root.cap, { yaw: 0.34, roll: 0.03 * drift(j, 2), x: -0.10, y: 0.006 * Math.sin(j * 6) });
    const come = 0.5 + 0.5 * Math.sin(TAU * 1.6 * into);
    cap = [[-0.20, 0.17, 0.12], [0.20 - 0.05 * come, 0.24 + 0.07 * come, 0.13 + 0.07 * (1 - come)]];
    head('cap', 0.05, 0.25, 0.06 * drift(j, 5));
    talk = 1;
    film[0] = 0.3;
  } else if (now === 'grandma') {
    show('gran');
    const tap = t >= cues.pane ? 1 : 0;
    const k = t - cues.pane;
    // Her new teeth: held up for us to see, then knocked on the glass. They go on talking when she's stopped.
    const lean = ease(k / 0.35);
    put(root.gran, { x: 0.02 * drift(j, 21) * (1 - tap), z: 0.035 * lean, roll: 0.05 * Math.sin(j * 2.1) * (1 - 0.8 * lean), pitch: 0.05 * lean });
    head('gran', 0.05 * drift(j, 22) + 0.05 * lean, 0.12 * drift(j, 23) * (1 - lean), 0.10 * Math.sin(j * 1.6) * (1 - lean) + 0.10 * lean);
    jaw('gran', tap ? 0.04 : flap(t, 3.3, 8) * 0.8);
    const knock = tap ? Math.max(0, Math.sin(TAU * 1.9 * k)) ** 3 * (k < 1.7 ? 1 : 0) : 0;
    part.granArm.rotation.set(-0.10 - 0.16 * knock, 0, 0.05 + 0.05 * drift(j, 24));
    part.granLow.rotation.set(0.42 * flap(t, 6.3, 4), 0, 0);
    part.granTop.rotation.set(-0.12 * flap(t, 6.3, 4), 0, 0);
    film[0] = 0.62;
    film[1] = 0.5;
  } else if (now === 'lights') {
    // The lamp goes down, the door shuts. His own light stays on.
    show('cap');
    const half = (cues.count - cues.lights) * 0.5;
    glow = 1 - 0.86 * ease((into - 0.15) / 1.1);
    key = 1 - 0.56 * ease((into - 0.15) / 1.1);
    const shut = clamp((into - half) / 0.28);
    part.door.rotation.y = -1.15 * (1 - shut * shut);
    const look = ease((into - 0.1) / 0.4);
    put(root.cap, { yaw: lerp(0.1, -0.42, look), y: 0.005 * Math.sin(j * 5), roll: 0.03 * drift(j, 2) - (shut >= 1 ? 0.05 * Math.exp(-8 * (into - half - 0.28)) : 0) });
    head('cap', 0.03, lerp(0, -0.35, look) + 0.05 * drift(j, 7), 0.05 * drift(j, 5));
    cap = [[-0.225, 0.29 - 0.10 * ease((into - 0.1) / 1.1), 0.12], [0.19, 0.16, 0.13]];
    talk = 1;
  } else if (now === 'count') {
    // Ten teeth, a number on each. And some more.
    show();
    const each = (cues.more - cues.count) / 10;
    s.teeth.forEach((q, i) => {
      const u = (into - i * each) / 0.24;
      const hop = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0;
      q.m.position.y = q.y - q.up * 0.035 * hop;
      q.m.scale.setScalar(1 + 0.22 * hop);
      q.m.rotation.z = 0.12 * hop * (i % 2 ? 1 : -1);
    });
    const k = clamp((t - cues.more) / 0.9);
    part.more.visible = k > 0;
    part.more.position.copy(s.more);
    part.more.position.z += -0.10 + 0.12 * ease(k);
    part.more.scale.set(1, 0.2 + 0.8 * ease(k), 1);
    part.more.position.y += 0.004 * Math.sin(t * 31) * k;
    film[0] = 6;
    film[1] = 0.36;
    key = 1.05;
  } else if (now === 'daddy') {
    // A felt dad waves, foam round his mouth. It opens. Nothing's said.
    show('cap', 'dad');
    const wave = Math.sin(TAU * 0.92 * Math.min(into, cues.nothing - cues.daddy) + 0.4); // (the wave stops for it)
    put(root.dad, { y: -0.55 * (1 - ease(into / 0.35)), roll: 0.03 * drift(j, 31), yaw: 0.16 });
    head('dad', 0.03, 0.10 + 0.04 * drift(j, 32), 0.09 * wave * 0.4);
    const say = Math.sin(Math.PI * clamp((t - cues.nothing) / 1.25)) ** 0.8; // once, wide, in the song's one quiet beat
    jaw('dad', 0.9 * say);
    arm.dad.reach(0.225 + 0.055 * wave, 0.36 - 0.012 * Math.abs(wave), 0.13);
    rod(rods.dad, arm.dad.hand);
    // The Captain looks at him; then, slowly, at us.
    const turn = ease((into - 1.6) / 1.4);
    put(root.cap, { x: 0.05, yaw: lerp(-0.45, -0.05, turn), roll: 0.02 * drift(j, 2), y: 0.004 * Math.sin(j * 4.5) });
    head('cap', 0.03, lerp(-0.42, -0.08, turn), 0.03 * drift(j, 5));
    cap = [[-0.20, 0.13, 0.14], [0.20, 0.13, 0.14]];
    talk = t < cues.nothing - 0.7 ? 1 : 0;
    film[0] = -0.3;
    key = 0.95;
  } else {
    // Leave him on the porch: the friends sway together, the smallest doesn't. The Captain's got nobody's hand in him.
    show('cap', ...FRIENDS, 'lil');
    const beat = Math.sin((TAU * (t - cues.leave)) / 2.4);
    FRIENDS.forEach((k, i) => {
      const much = now === 'child' ? 0.45 : 1; // (closer to them: not across the smallest one)
      put(root[k], { roll: -0.13 * beat * much, x: 0.03 * beat * much, y: 0.008 * Math.abs(beat) });
      head(k, 0.02, 0.03 * drift(j, i), -0.05 * beat);
      jaw(k, 0.8 * flap(t + i * 0.05, 2.3, 1));
    });
    put(root.cap, { pitch: 0.50, roll: 0.16, y: -0.10, z: 0.02, x: -0.05 });
    head('cap', 0.62, 0.10, 0.22);
    jaw('cap', 0.55);
    cap = [[-0.20, 0.02, 0.10], [0.20, 0.0, 0.10]];
    key = 0.72;
    glow = 0.5;
    film[0] = 0.4;
    if (now === 'child') lids.open = blinkAt(t - cues.little);
  }

  if (cap) {
    arm.capR.reach(...cap[0]);
    arm.capL.reach(...cap[1]);
    rod(rods.capR, arm.capR.hand);
    rod(rods.capL, arm.capL.hand);
    if (talk) jaw('cap', flap(t, 3.7, 2));
  }
  // The smallest one: quite still, but it breathes.
  root.lil.position.y += 0.0025 * Math.sin(t * 1.9);
  for (const k of ['lilLidL', 'lilLidR']) part[k].rotation.x = lerp(0, -1.75, lids.open);
  if (now !== 'count') part.more.visible = false;

  light.uKey.value = key;
  light.uTint.value.setRGB(1, 1 - 0.62 * red, 1 - 0.72 * red);
  light.uMid.value.set(group0(root).x + film[0], group0(root).y + film[1], group0(root).z);
  lamp.color.setRGB(glow * lerp(1.25, 1.2, red), glow * lerp(1.12, 0.22, red), glow * lerp(0.9, 0.12, red));
  const b = 0.32 + 2.3 * talkLight(t, talk);
  bulb.color.setRGB(b, b * 0.92, b * 0.68);

  // The toothbrush, stood up in his left hand like a staff.
  function brushUp() {
    part.brush.visible = true;
    root.cap.updateWorldMatrix(true, false);
    arm.capL.reach(...cap[1]);
    root.cap.parent.worldToLocal(root.cap.localToWorld(grip.copy(arm.capL.hand)));
    grip.z += 0.012;
    holdBrush(part.brush, grip, dir.set(0.05 + 0.03 * drift(j, 4), 1, -0.02), face.set(0, 0, 1), 0.17);
  }
}

const group0 = (root) => root.cap.parent.getWorldPosition(new THREE.Vector3());
