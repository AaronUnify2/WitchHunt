// Captain Porchlight (Dec 24; Aaron's idea, song and picks, docs/MEDIA_PLAN.md): a felt puppet show on the comms room's
// monitors, in a cutscene (the actor kind 'porchlight'). It's a safety film for children: what to do when the dead come
// home, shown one rule at a time, with gold stars. The Men in Black made it, and they mean it kindly.
//
//  - The stage and everyone on it are made ahead of time (tools/rooms/porchlight.py, public/rooms/porchlight.*), each
//    part that moves its own piece; this hangs them on each other and works them. Its frame: x right, y up from the top of
//    the rail they stand behind, z toward the camera; the bedroom's stood at x = ROOM, its floor at y 0.
//  - Everything's worked out from the film's own time (the song's, in seconds) and the cues (the actor's `cues`: when each
//    line begins, Aaron's timestamps), so it can be run to any moment, and retimed by changing them.
//  - Nobody in it's afraid. The one who made it is in it: a man in a dark suit, at the back of things, whom nobody
//    mentions. He's the only one with nothing working him. At the end he's at the front.
//  - Dec 27 (Aaron): the Captain isn't a puppet. He's something from another dimension, posing as one, working for the
//    government; that comes out later. What gives him away here, and nobody says so: everyone else is worked by rods from
//    under the rail, he hangs on strings; his eyes are bubbles and he blinks; and his face feels what he's singing
//    (FEELING, BLINKS). When the man comes at the end everybody's a puppet again, him too, and he blinks once more.

import * as THREE from 'three';
import { buildRoom, dropRoom, wantRoom, whenRoom } from './rooms.js';
import { roomFiles } from '../core/gameFiles.js';

const ID = 'porchlight';
export const ROOM = 6;
export const CHILDREN = ['girl', 'boy'];
export const CAST = ['cap', 'girl', 'boy', 'dog', 'gran', 'dad', 'man'];
// Who hangs from what (the rest hang from their own body, or the bedroom's door).
const PARENT = { capBulb: 'capHead', capForeR: 'capArmR', capForeL: 'capArmL', dadFore: 'dadArm', manFore: 'manArm' };
for (const k of ['cap', 'girl', 'boy', 'dog', 'gran', 'dad']) PARENT[`${k}Jaw`] = `${k}Head`;
for (const k of CHILDREN) Object.assign(PARENT, { [`${k}ForeR`]: `${k}ArmR`, [`${k}ForeL`]: `${k}ArmL`, [`${k}StarsH`]: `${k}Head` });
for (const s of ['R', 'L']) for (const k of ['Eye', 'Lid', 'Low', 'Brow']) PARENT[`cap${k}${s}`] = 'capHead';
const ON_DOOR = ['blind', 'shadow', 'shadowArm', 'bolt'];

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
// 0 to 1 between a and b, eased; and there and back again.
const ease = (t, a, b) => smooth((t - a) / (b - a));
const lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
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
// Singing, a syllable at a time: how wide the mouth is at t (solo: [[from, to, how wide]...]). A held note trembles a little.
export function sings(t, solo = []) {
  let open = 0;
  for (const [a, b, wide] of solo) open = Math.max(open, wide * smooth((t - a + 0.05) / 0.07) * (1 - smooth((t - b + 0.02) / 0.08)));
  return open * (1 - 0.10 * (0.5 + 0.5 * Math.sin(t * 34)));
}
// Something put on with a press: nothing, a little too big, itself.
export const pop = (u) => (u <= 0 ? 0 : 1 - Math.exp(-11 * u) * Math.cos(15 * u));

// The Captain's face. lid: how open his eyes are (1: as a puppet's would be); low: the lids under them, pushed up by his
// cheeks; up: his brows; worry: their inner ends raised; look: where his eyes are, [across, up] (-1..1).
const FACES = {
  still: { lid: 1, low: 0, up: 0, worry: 0, look: [0, 0] },
  bright: { lid: 1, low: 0.22, up: 0.5, worry: 0.05, look: [0, 0] },
  proud: { lid: 0.86, low: 0.45, up: 0.62, worry: 0, look: [0, 0.1] },
  fond: { lid: 0.8, low: 0.78, up: 0.36, worry: 0.25, look: [0, 0] },
  urgent: { lid: 1.12, low: 0, up: 1, worry: 0.6, look: [0.35, 0] },
  gentle: { lid: 0.78, low: 0.3, up: 0.2, worry: 0.85, look: [-0.75, -0.25] },
  sorry: { lid: 0.62, low: 0.18, up: -0.05, worry: 1, look: [0, -0.35] },
  away: { lid: 0.62, low: 0.1, up: 0, worry: 1, look: [-0.8, 0.1] },
};
// What he feels and when: [cue, seconds after it, the face, how long it takes to come].
const FEELING = [
  ['hello', -5, 'bright', 0.1],
  ['captain', -0.1, 'proud', 0.4],
  ['captain', 1.45, 'fond', 0.5],
  ['bed', -0.05, 'urgent', 0.05],
  ['pane', -0.05, 'gentle', 0.05],
  ['pane', 1.95, 'fond', 0.4],
  ['leave', -0.05, 'away', 0.05], // (at the shut door)
  ['leave', 1.15, 'sorry', 0.5],
  ['good', -0.05, 'fond', 0.05],
  ['soon', 0.25, 'sorry', 0.45], // (he knows who)
];
// His blinks: [cue, seconds after it, how long shut]. One eye's a hair behind the other (much more and it'd be a wink).
const BLINKS = [
  ['captain', 1.0, 0.07],
  ['bed', 1.75, 0.04],
  ['pane', 2.2, 0.05],
  ['leave', 1.95, 0.16],
  ['good', 1.25, 0.05],
];
export const LAST_BLINK = 1.15; // seconds after the man comes
export function faceAt(t, cues, come = COME) {
  const f = { ...FACES.still, look: [0, 0] };
  const to = (g, k) => {
    for (const n of ['lid', 'low', 'up', 'worry']) f[n] = lerp(f[n], g[n], k);
    f.look = mix(f.look, g.look, k);
  };
  for (const [cue, after, name, over] of FEELING) to(FACES[name], ease(t, cues[cue] + after, cues[cue] + after + over));
  to(FACES.still, t >= cues.soon + come ? 1 : 0); // (all at once: nobody home)
  const shut = (late) => {
    let k = 0;
    for (const [cue, after, hold] of [...BLINKS, ['soon', come + LAST_BLINK, 0.12]]) {
      const u = t - cues[cue] - after - late;
      k = Math.max(k, smooth(u / 0.10) * (1 - smooth((u - 0.10 - hold) / 0.17)));
    }
    return k;
  };
  return { ...f, shut: { R: shut(0), L: shut(0.018) } };
}

// Which part of the show time t is in, and how far into it: [name, seconds]. (Before `hello`: the title.)
export const PARTS = ['hello', 'captain', 'dogs', 'bed', 'grandma', 'pane', 'lights', 'count', 'more', 'daddy', 'face', 'leave', 'child', 'blind', 'good', 'soon'];
export function partAt(t, cues) {
  let at = 'title';
  let from = 0;
  for (const p of PARTS) if (t >= cues[p]) [at, from] = [p, cues[p]];
  return [at, t - from];
}

// When each of them's given a star, on the show's clock.
export const starAt = (who, cues) => (who === 'girl' ? cues.pane + 1.95 : cues.lock + 1.15);
// When the headlights have gone by, and he's there.
export const COME = 1.05;

// The show's own light: one warm key from the front and above, a little from everywhere, falling off toward the sides;
// uLamp: one lamp near something; uBeam: a car's lights going across (where along x, how strong); uDeep: how dark it is
// out past the house.
function showMaterial(map, light) {
  const m = new THREE.MeshBasicMaterial({ map, vertexColors: true, fog: false });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, light);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShowN;\nvarying vec3 vShowP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShowN = mat3( modelMatrix ) * normal;\nvShowP = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vShowN;\nvarying vec3 vShowP;\nuniform vec3 uTint;\nuniform float uKey;\nuniform vec3 uMid;\nuniform vec4 uLamp;\nuniform vec2 uBeam;\nuniform float uDeep;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 sn = normalize( vShowN );
        vec3 sl = normalize( vec3( -0.42, 0.62, 0.66 ) );
        vec2 so = ( vShowP.xy - uMid.xy ) / vec2( 1.5, 1.2 );
        float pool = 1.0 - 0.45 * smoothstep( 0.35, 1.3, length( so ) );
        float sk = max( 0.0, dot( sn, sl ) );
        vec3 lit = vec3( 0.40, 0.40, 0.44 ) + vec3( 0.86, 0.80, 0.68 ) * sk + vec3( 0.10, 0.11, 0.16 ) * max( 0.0, sn.x );
        lit *= pool * uKey * uTint * ( 1.0 - uDeep * smoothstep( -1.0, -1.6, vShowP.z - uMid.z ) );
        vec3 ld = uLamp.xyz - vShowP;
        lit += vec3( 1.30, 0.94, 0.54 ) * uLamp.w * ( 0.30 + 0.70 * max( 0.0, dot( sn, normalize( ld ) ) ) ) / ( 1.0 + 11.0 * dot( ld, ld ) );
        float bx = ( vShowP.x - uBeam.x ) / 0.42;
        lit += vec3( 1.5, 1.5, 1.38 ) * uBeam.y * exp( -bx * bx ) * ( 0.25 + 0.75 * max( 0.0, sn.z ) );
        diffuseColor.rgb *= lit;`,
      );
  };
  m.customProgramCacheKey = () => 'porchlight';
  return m;
}

const A = new THREE.Vector3();
const B = new THREE.Vector3();
const C = new THREE.Vector3();
const D = new THREE.Vector3();
const E = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const Q = new THREE.Quaternion();

// An arm in two pieces, its hand put at a point (in its puppet's own frame): the elbow goes out and down.
class Arm {
  constructor(upper, fore, hand) {
    this.upper = upper;
    this.fore = fore;
    this.shoulder = upper.position.clone();
    this.toElbow = fore.position.clone();
    this.toHand = hand.clone();
    this.hand = new THREE.Vector3();
    this.side = Math.sign(this.shoulder.x) || 1;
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
  group.userData.ready = false; // (the cutscene waits for it: story/Cutscenes.js)
  group.userData.files = roomFiles(ID);
  wantRoom(ID);
  whenRoom(ID, () => {
    if (gone) return;
    show = assemble(group);
    film.ready = group.userData.ready = true;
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

// The pieces hung on each other: { root: { cap, dog, ... }, part: { capHead, ... }, arm, rods, light, own, dispose }.
function assemble(group) {
  const room = buildRoom(ID, { pivots: 'own', soft: null });
  const pivots = room.header.pivots;
  const light = { uTint: { value: new THREE.Color(1, 1, 1) }, uKey: { value: 1 }, uMid: { value: new THREE.Vector3() }, uLamp: { value: new THREE.Vector4() }, uBeam: { value: new THREE.Vector2() }, uDeep: { value: 0 } };
  const map = room.material.map;
  const felt = showMaterial(map, light);
  const part = room.meshes;
  // What gives its own light, or is a picture of a place: a colour each.
  const own = { glow: part.glow.material };
  for (const name of ['capBulb', 'shade', 'blind', 'shadow', 'out', 'rain']) own[name] = new THREE.MeshBasicMaterial({ map, fog: false });
  for (const [name, m] of Object.entries(part)) {
    m.castShadow = m.receiveShadow = false;
    if (name !== 'glow') m.material = own[name === 'shadowArm' ? 'shadow' : name] ?? felt;
  }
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
  for (const name of ON_DOOR) {
    part[name].position.set(...pivots[name].map((v, i) => v - pivots.rdoor[i]));
    part.rdoor.add(part[name]);
  }
  for (const m of Object.values(part)) if (!m.parent || m.parent === room.group) group.add(m);
  const arm = {};
  const armOf = (upper, fore) => new Arm(part[upper], part[fore], handOf(part[fore].geometry));
  for (const k of ['cap', ...CHILDREN]) for (const s of ['R', 'L']) arm[k + s] = armOf(`${k}Arm${s}`, `${k}Fore${s}`);
  arm.dad = armOf('dadArm', 'dadFore');
  arm.man = armOf('manArm', 'manFore');
  // The rods, from a hand down out of sight. The man's got none; and the Captain's on strings, up out of sight.
  const rodGeometry = new THREE.CylinderGeometry(0.0028, 0.0028, 1, 6).translate(0, -0.5, 0);
  const rodMaterial = new THREE.MeshBasicMaterial({ color: 0x0c0c0e, fog: false });
  const rods = {};
  for (const name of Object.keys(arm)) {
    if (name === 'man' || name.startsWith('cap')) continue;
    rods[name] = new THREE.Mesh(rodGeometry, rodMaterial);
    root[CAST.find((k) => name.startsWith(k))].add(rods[name]);
  }
  const stringGeometry = new THREE.CylinderGeometry(0.0021, 0.0021, 1, 5).translate(0, 0.5, 0);
  const strings = STRINGS.map((on) => {
    const m = new THREE.Mesh(stringGeometry, rodMaterial);
    m.frustumCulled = false;
    group.add(m);
    return { on, m };
  });
  // (The one that goes slack, hanging in a loop: slackAt.)
  const loose = new THREE.InstancedMesh(stringGeometry, rodMaterial, LOOSE);
  loose.frustumCulled = false;
  loose.visible = false;
  group.add(loose);
  const home = Object.fromEntries(['redsky', 'rain', 'bolt', 'shadowArm', 'capBrowR', 'capBrowL'].map((k) => [k, part[k].position.clone()]));
  return {
    root,
    part,
    arm,
    rods,
    strings,
    loose,
    home,
    light,
    own,
    dispose() {
      for (const m of [felt, rodMaterial, ...Object.values(own)]) if (m !== own.glow) m.dispose();
      rodGeometry.dispose();
      stringGeometry.dispose();
      for (const { m } of strings) m.removeFromParent();
      loose.removeFromParent();
      loose.dispose();
      for (const m of Object.values(part)) m.removeFromParent();
      room.dispose();
    },
  };
}

// Where the Captain's strings are tied (on what, and where on it from its pivot), and how far up they go.
const STRINGS = [['hand', 'R'], ['hand', 'L'], ['body', [-0.128, 0.258, -0.005]], ['body', [0.128, 0.258, -0.005]], ['head', [-0.096, 0.296, -0.035]], ['head', [0.096, 0.296, -0.035]]];
const FLY = 1.7;
// Dec 27 (Aaron's pick): saluting, the string to his raised hand goes slack; and his arm stays where it is. Nobody remarks on it.
// How slack (0: taut), a little loose swing as it drops, until the picture changes.
const LOOSE = 24; // pieces it's drawn in
export const SLACK = 0.62; // seconds after he says who he is
export function slackAt(t, cues) {
  const u = t - cues.captain - SLACK;
  return u <= 0 || t >= cues.dogs ? 0 : 1 - Math.exp(-6.5 * u) * Math.cos(9 * u);
}
// Where a loose string is, u of the way from the hand (a) up to where it comes from (b): down in a loop beside the arm, then up.
export function loosePoint(a, b, u, k) {
  const g = (u / 0.13) * Math.exp(1 - u / 0.13);
  const out = Math.sin(Math.PI * Math.min(1, u / 0.62)); // (out to the side, where the wall's behind it)
  return [lerp(a[0], b[0], u) - 0.17 * k * out, lerp(a[1], b[1], u) - 0.33 * k * g, lerp(a[2], b[2], u) + 0.06 * k * g];
}

// The loose one, drawn in pieces from the hand (at) toward where it comes from (way: how far, and which way).
const M = new THREE.Matrix4();
function hang(mesh, at, way, k) {
  const a = at.toArray();
  const b = [a[0] + way.x, a[1] + way.y, a[2] + way.z];
  let from = a;
  for (let i = 0; i < LOOSE; i++) {
    const to = loosePoint(a, b, ((i + 1) / LOOSE) ** 1.6, k); // (finer where it's looped)
    const d = C.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const l = d.length();
    Q.setFromUnitVectors(UP, d.normalize());
    mesh.setMatrixAt(i, M.compose(D.set(...from), Q, E.set(1, l, 1)));
    from = to;
  }
  mesh.instanceMatrix.needsUpdate = true;
}

// ---- working them ---------------------------------------------------------------------------------------------------

const DOOR_OPEN = -1.5;
const LID = (62 * Math.PI) / 180; // his lids, from shut to as open as a puppet's eye
const LOW = (40 * Math.PI) / 180;
const FLOOR = 0.12; // a child's own middle, when they're stood on the bedroom's floor
const UNDER = { girl: 0.68, boy: 1.06 }; // where each of them lies, under the bed
const DAY = [1, 1, 1];
const DUSK = [0.66, 0.76, 0.98];
const NIGHT = [0.50, 0.62, 1.0];

// His cap's light: on when he talks, off when he stops, and always a little out.
function talkLight(t, talking) {
  if (!talking) return 0.06;
  return 0.35 + 0.65 * (hash(Math.floor(t * 3.4) + 3) > 0.34 ? 1 : 0.1);
}

export function play(s, t, cues) {
  const { root, part, arm, rods, light, own, home } = s;
  const [now, into] = partAt(t, cues);
  const indoors = cues.bed <= t && t < cues.good;
  for (const k of CAST) root[k].visible = false;
  const R = ROOM;
  // Somebody's place on the stage (theirs, if it isn't said), and how they're turned.
  const put = (k, { at, x = 0, y = 0, z = 0, yaw = 0, pitch = 0, roll = 0 } = {}) => {
    const g = root[k];
    g.visible = true;
    if (at) g.position.set(...at);
    else g.position.copy(g.userData.at);
    g.position.x += x;
    g.position.y += y;
    g.position.z += z;
    g.rotation.set(pitch, yaw, roll, 'YXZ');
    g.updateWorldMatrix(true, false);
    head(k, 0, 0, 0);
    if (part[`${k}Jaw`]) jaw(k, 0);
  };
  const jaw = (k, open) => part[`${k}Jaw`].rotation.set(open * 0.42, 0, 0);
  const head = (k, pitch, yaw, roll) => part[`${k}Head`].rotation.set(pitch, yaw, roll);
  // A hand put somewhere: in their own frame, or (stage) on the stage.
  const reach = (name, p) => {
    arm[name].reach(...p);
    if (rods[name]) {
      const h = arm[name].hand;
      rods[name].position.copy(h);
      const g = rods[name].parent;
      A.set(-h.x * 0.12, 0.7, 0.02).normalize();
      if (Math.abs(g.rotation.x) > 0.6) rods[name].visible = false; // (lying down)
      else rods[name].visible = true;
      rods[name].quaternion.setFromUnitVectors(B.set(0, 1, 0), A);
    }
  };
  const own_ = (k, p) => root[k].worldToLocal(root[k].parent.localToWorld(C.set(...p))).toArray();
  const both = (k, r, l) => (reach(`${k}R`, r), reach(`${k}L`, l));
  const rest = (k, i = 0) => both(k, [-0.095, 0.045 + 0.006 * drift(t, i + 40), 0.075], [0.095, 0.045 + 0.006 * drift(t, i + 41), 0.075]);
  // Clapping: their hands meet, and part.
  const clap = (k, i, much = 1) => {
    const c = Math.abs(Math.sin(TAU * 1.55 * t + i * 0.9));
    const w = 0.022 + 0.055 * c * much;
    both(k, [-w, 0.115, 0.135], [w, 0.115, 0.135]);
  };
  const smile = (k, open = 0.16) => jaw(k, open);
  const capHands = (r, l) => both('cap', r, l);

  // What it's all lit by, unless it says otherwise.
  let key = 1;
  let tint = DAY;
  let red = 0;
  let porch = 1; // the porch's lamp
  let lamp = [0, 0, 0, 0];
  let beam = [0, 0];
  let deep = 0;
  let out = [1, 1, 1];
  let blind = 0.42;
  let shadow = false;
  let talk = 0;
  let mid = [0, 0.3];
  let clock = 4.6;
  part.rdoor.rotation.y = 0;
  part.door.rotation.y = 0;
  part.bolt.position.copy(home.bolt);
  part.redsky.position.copy(home.redsky);
  part.redsky.visible = false;
  part.rain.visible = false;
  part.shadowArm.position.copy(home.shadowArm);
  part.shadowArm.rotation.z = 0;
  let sky = 0;

  // The Captain, singing: a little of everything.
  const captain = (o, look = [0, 0], how = 1) => {
    put('cap', { ...o, y: (o.y ?? 0) + 0.006 * Math.sin(t * 5.2) * how, roll: (o.roll ?? 0) + 0.035 * drift(t, 2) * how });
    head('cap', 0.04 * drift(t, 5) + look[0], 0.06 * drift(t, 7) + look[1], 0.04 * drift(t, 8));
  };
  // Lying on their front, their faces to us.
  const lie = (k, i, { x = UNDER[k], z = -0.60, down = 1, y = null, yaw = 0 } = {}) => {
    put(k, { at: [R + x, y ?? lerp(FLOOR, 0.082, down), z], pitch: (Math.PI / 2) * down, yaw });
    head(k, -(Math.PI / 2 - 0.10) * down + 0.03 * drift(t, i), 0.08 * drift(t * 0.7, i + 3), 0.06 * drift(t, i + 9));
  };
  // Counting: a hand and then the other, patted on the floor; and a nod with each.
  const count = (k, i) => {
    const c = Math.sin(TAU * 1.7 * t + i * 1.3);
    both(k, [-0.075, 0.245, 0.055 - 0.05 * Math.max(0, c)], [0.075, 0.245, 0.055 - 0.05 * Math.max(0, -c)]);
    part[`${k}Head`].rotation.x += 0.05 * Math.abs(c);
    smile(k, 0.12 + 0.55 * flap(t, 3.4, i + 3));
  };

  if (now === 'title' || now === 'hello' || now === 'captain') {
    // A fine day. Up they pop, him first, a little too far; and wave.
    const u = t - cues.hello + 0.45;
    const up = (d) => (u - d <= 0 ? 0 : 1 - Math.exp(-7 * (u - d)) * Math.cos(9 * (u - d)));
    const wave = Math.sin(TAU * 1.9 * u) * clamp((u - 0.7) * 2) * (1 - ease(t, cues.captain - 0.5, cues.captain));
    captain({ y: -0.74 * (1 - up(0)), yaw: 0.08 * drift(t * 0.8, 3) });
    const salute = ease(t, cues.captain, cues.captain + 0.45); // (and he holds it: his string's gone slack, and his arm hasn't)
    head('cap', 0.04 * drift(t, 5) - 0.06 * salute, 0.08 * drift(t, 7), 0.07 * wave - 0.09 * salute);
    capHands(mix([-0.235 + 0.055 * wave, 0.335 - 0.012 * Math.abs(wave), 0.10], [-0.125, 0.42, 0.13], salute), [0.20, 0.155 + 0.012 * drift(t, 4), 0.125]);
    talk = (into > 0 && into < 1.1 && now === 'hello') || (now === 'captain' && into < 1.6) ? 1 : 0;
    CHILDREN.forEach((k, i) => {
      const d = 0.28 + 0.16 * i;
      const side = i ? 1 : -1;
      put(k, { y: -0.60 * (1 - up(d)) + 0.008 * Math.abs(Math.sin(t * 4.1 + i)), roll: 0.06 * Math.sin(t * (2.3 + 0.3 * i) + i), yaw: -side * 0.10 });
      const adore = ease(t, cues.captain - 0.2, cues.captain + 0.4); // (they look up at him)
      head(k, -0.16 * adore + 0.03 * drift(t, i), side * -0.55 * adore + 0.06 * drift(t, i + 3), 0.06 * Math.sin(t * 2.1 + i));
      const w = Math.sin(TAU * 2.3 * t + i * 2) * (1 - adore);
      const hi = [side * (0.125 + 0.03 * w), lerp(0.225, 0.09, adore), 0.07];
      const lo = [side * -0.095, lerp(0.05, 0.09, adore), 0.08];
      both(k, i ? lo : hi, i ? hi : lo);
      smile(k, now === 'hello' && into > 0 ? 0.15 + 0.6 * flap(t + i * 0.2, 3.1, i) : 0.16);
    });
    put('man');
  } else if (now === 'dogs') {
    // It barks. In the middle of one, it stops; and looks past us at something. The sky's wound down behind it.
    const quiet = t >= cues.quiet;
    const turn = ease(t, cues.quiet + 0.30, cues.quiet + 0.95);
    const b = quiet ? 0 : Math.max(0, Math.sin(TAU * 2.6 * into));
    put('dog', { y: 0.022 * b, pitch: -0.05 * b, yaw: lerp(0.25, 0.02, turn), z: 0.02 * b });
    head('dog', lerp(-0.10 - 0.16 * b, -0.02, turn), lerp(0.16, -0.36, turn), 0);
    jaw('dog', quiet ? lerp(0.95, 0.30, turn) : 0.10 + 1.05 * b);
    sky = ease(t, cues.red - 0.35, cues.red + 0.75);
    const notch = (Math.floor(sky * 7) + smooth((sky * 7 - Math.floor(sky * 7)) * 1.6)) / 7; // on a crank
    part.redsky.visible = sky > 0;
    part.redsky.position.y += 2.25 * (1 - clamp(notch));
    red = sky;
    mid = [1.95, 0.35];
    put('man', { at: [2.53, -0.03, -1.20] });
  } else if (now === 'bed') {
    // Come in, come in: through the door, across the floor, down, and backwards under it.
    part.rdoor.rotation.y = DOOR_OPEN;
    red = 0.42;
    out = [1.15, 0.36, 0.22];
    key = 0.98;
    captain({ at: [R - 0.50, 0.13, -0.56], yaw: 0.45 }, [0.05, 0.25]);
    const come = 0.5 + 0.5 * Math.sin(TAU * 1.6 * into);
    capHands([-0.20, 0.17, 0.12], [0.20 - 0.05 * come, 0.24 + 0.07 * come, 0.13 + 0.07 * (1 - come)]);
    talk = 1;
    CHILDREN.forEach((k, i) => {
      const d = 0.05 + 0.42 * i;
      const run = clamp((into - d) / 1.15);
      const flop = ease(into, d + 1.18, d + 1.46);
      const back = ease(into, d + 1.48, d + 1.92);
      const x = lerp(-0.80, UNDER[k], smooth((run - 0.16) / 0.84) * 0.6 + clamp((run - 0.16) / 0.84) * 0.4);
      const z = lerp(-1.02, -0.12, smooth(run * 3));
      const yaw = lerp(lerp(0.2, 1.25, smooth(run * 4)), 0, ease(into, d + 1.0, d + 1.2));
      if (flop <= 0) {
        put(k, { at: [R + x, FLOOR + 0.045 * Math.abs(Math.sin(TAU * 1.9 * (into - d))) * (run < 1 ? 1 : 0), z], yaw, roll: 0.10 * Math.sin(TAU * 1.9 * (into - d)) * (run < 1 ? 1 : 0) });
        head(k, 0.02, -yaw * 0.45, 0);
        const g = Math.sin(TAU * 1.9 * (into - d));
        both(k, [-0.11, 0.08 + 0.05 * g, 0.09], [0.11, 0.08 - 0.05 * g, 0.09]);
      } else {
        lie(k, i, { x: UNDER[k], z: lerp(lerp(-0.14, -0.26, flop), -0.60, back), down: flop });
        both(k, [-0.08, lerp(0.10, 0.24, flop), 0.055], [0.08, lerp(0.10, 0.24, flop), 0.055]);
      }
      smile(k, 0.2);
      if (into < d) root[k].visible = false;
    });
    mid = [R + 0.05, 0.35];
  } else if (now === 'grandma') {
    // Through the glass. She's been out there a while.
    tint = DUSK;
    key = 0.92;
    out = [0.62, 0.68, 0.78];
    part.rain.visible = true;
    put('gran', { x: 0.010 * drift(t, 21), z: -0.05 + 0.10 * ease(into, 0.8, 3.2), roll: 0.04 * Math.sin(t * 1.1) });
    head('gran', 0.02 * drift(t, 22), 0.05 * drift(t, 23), lerp(0, 0.24, ease(into, 0.9, 2.6)));
    jaw('gran', 0.10);
    part.granArm.rotation.set(0.55 * (1 - ease(into, 2.3, 3.2)), 0, 0);
    mid = [R + 0.06, 0.55];
  } else if (now === 'pane') {
    // She taps. The girl would tap back. He'd rather she didn't; and she's given a star for it.
    tint = DUSK;
    key = 0.95;
    out = [0.62, 0.68, 0.78];
    part.rain.visible = true;
    const knock = Math.max(0, Math.sin(TAU * 2.1 * (into - 0.05))) ** 3 * (into < 0.98 || into > 2.0 ? 1 : 0);
    put('gran', { z: 0.05, x: 0.03, roll: 0.02 });
    head('gran', 0.05, -0.05, 0.24);
    jaw('gran', 0.10);
    part.granArm.rotation.set(-0.02 - 0.18 * knock, 0, 0);
    const up = ease(into, 0.30, 0.90);
    const down = ease(into, 1.22, 1.62);
    const turn = ease(into, 1.42, 1.90);
    const girl = [R - 0.27, 0.225, -0.56];
    put('girl', { at: girl, yaw: lerp(Math.PI - 0.12, 0.42, turn), y: 0.006 * Math.sin(t * 5) });
    head('girl', lerp(-0.22, 0.0, turn), lerp(-0.1, -0.05, turn), 0.05 * drift(t, 3));
    smile('girl', 0.22);
    const pane = [R - 0.085, 0.485, -0.70];
    const low = [R - 0.08, 0.29, -0.46];
    const hers = mix(mix([R - 0.15, 0.27, -0.60], pane, up), low, down);
    reach('girlR', turn < 0.4 ? own_('girl', hers) : mix(own_('girl', low), [-0.10, 0.05, 0.075], ease(into, 1.6, 1.95)));
    reach('girlL', [0.10, 0.05, 0.075]);
    captain({ at: [R + 0.24, 0.13, -0.33], yaw: lerp(-1.25, -0.42, ease(into, 2.0, 2.4)) }, [0.10, lerp(-0.28, 0.0, ease(into, 2.0, 2.4))], 0.4);
    const take = ease(into, 0.80, 1.16);
    const press = ease(into, 1.62, 1.90) - ease(into, 2.08, 2.35);
    const his = mix(mix([R + 0.10, 0.28, -0.28], hers.map((v, i) => v + [0.03, 0.02, 0.05][i]), take * (1 - ease(into, 1.62, 1.8))), [R - 0.17, 0.32, -0.44], press);
    capHands(own_('cap', his), [0.20, 0.12, 0.12]);
    talk = into < 1.5 ? 1 : 0;
    mid = [R + 0.05, 0.5];
  } else if (now === 'lights') {
    // The lamp, down; the bolt, across. She's still there.
    const dim = ease(into, 0.55, 1.35);
    const go = ease(t, cues.lock - 0.45, cues.lock + 0.05);
    const slide = ease(t, cues.lock + 0.35, cues.lock + 0.60);
    const turn = ease(t, cues.lock + 0.66, cues.lock + 1.08);
    tint = mix(DUSK, NIGHT, dim);
    key = lerp(0.62, 0.50, dim);
    lamp = [R - 0.33, 0.46, -0.58, 1.7 * (1 - dim)];
    out = mix([0.55, 0.60, 0.70], [0.20, 0.24, 0.36], dim);
    part.rain.visible = true;
    put('gran', { z: 0.05, x: 0.05 });
    head('gran', 0.04, -0.12, 0.24);
    jaw('gran', 0.10);
    part.granArm.rotation.set(-0.02, 0, 0);
    const yaw = lerp(lerp(0.75, -2.45, go), 0.10, turn);
    put('boy', { at: mix(mix([R - 0.52, FLOOR, -0.46], [R - 0.46, FLOOR, -0.64], go), [R - 0.50, FLOOR, -0.48], turn), yaw, y: 0.012 * Math.abs(Math.sin(t * 7)) * (go > 0 && go < 1 ? 1 : 0) });
    head('boy', lerp(0.05, -0.05, go), lerp(0.12, -0.1, go) * (1 - turn), 0.04 * drift(t, 6));
    smile('boy', 0.2);
    const knob = [R - 0.345 + 0.02 * Math.cos(3 * dim), 0.40, -0.62];
    const bolt = [R - 0.595 + 0.045 * slide, 0.345, -0.835];
    reach('boyL', go < 0.3 ? own_('boy', knob) : mix([0.10, 0.06, 0.08], own_('boy', bolt), go * (1 - turn)));
    reach('boyR', [-0.10, 0.05, 0.075]);
    part.bolt.position.x += 0.046 * slide;
    mid = [R - 0.42, 0.42];
  } else if (now === 'count' || now === 'more') {
    // Under the bed, counting. Then some more: the clock goes round, and it's day, and it's night, and it's day.
    tint = NIGHT;
    key = 0.80;
    CHILDREN.forEach((k, i) => {
      lie(k, i);
      count(k, i);
    });
    part.bolt.position.x += 0.046;
    out = [0.20, 0.24, 0.36];
    mid = [R + 0.87, 0.2];
    if (now === 'more') {
      const u = into / (cues.daddy - cues.more);
      clock = 4.6 + 42 * u;
      const suns = u * 2; // night, day, twice
      const d = ease(suns % 1, 0.36, 0.50) * (1 - ease(suns % 1, 0.88, 1.0));
      out = mix([0.16, 0.20, 0.34], [1.12, 1.10, 1.0], d);
      tint = mix(NIGHT, DAY, d);
      key = lerp(0.62, 0.95, d);
      // The first night she's at the window. The next day, somebody else is. After that nobody is.
      if (suns < 0.42) {
        put('gran', { z: 0.05 });
        head('gran', 0.05, 0, 0.24);
        jaw('gran', 0.10);
      } else if (suns < 1.0) put('man', { at: [R - 0.03, 0.15, -1.22] });
      mid = [R + 0.45, 0.4];
    }
  } else if (now === 'daddy' || now === 'face' || now === 'leave') {
    // It's Daddy, on the porch, under the light. He waves, so she does. He says nothing. She shuts the door.
    tint = NIGHT;
    key = 0.62;
    out = [0.12, 0.15, 0.27];
    const shut = now === 'leave' ? clamp((t - cues.leave - 0.30) / 0.52) ** 1.7 : 0;
    part.rdoor.rotation.y = DOOR_OPEN * (1 - shut);
    lamp = [R - 0.66, 0.84, -0.96, 1.9 * (1 - 0.75 * shut)];
    const wave = Math.sin(TAU * 0.92 * Math.min(t, now === 'face' || now === 'daddy' ? cues.nothing : 99) + 0.4);
    if (shut < 1) {
      put('dad', { roll: 0.02 * drift(t, 31), y: 0.004 * drift(t, 33) });
      head('dad', 0.03 - 0.12 * ease(t, cues.nothing, cues.nothing + 0.4) * (1 - ease(t, cues.nothing + 0.8, cues.nothing + 1.25)), 0.10 + 0.04 * drift(t, 32), 0.10 + 0.04 * wave);
      jaw('dad', 0.80 * Math.sin(Math.PI * clamp((t - cues.nothing) / 1.25)) ** 0.8); // once, wide, in the song's one quiet beat
      reach('dad', [0.196 + 0.045 * wave, 0.355 - 0.012 * Math.abs(wave), 0.13]);
    } else shadow = true;
    if (now !== 'face') {
      const turn = ease(t, cues.leave + 1.15, cues.leave + 1.7);
      put('girl', { at: [R - 0.29, FLOOR, -0.53], yaw: lerp(-2.45, 0.12, turn) });
      head('girl', lerp(-0.18, 0, turn), 0.05 * drift(t, 3), 0.05 * drift(t, 4));
      smile('girl', 0.2);
      const hello = now === 'daddy' ? ease(into, 0.7, 1.05) : 1 - ease(t, cues.leave, cues.leave + 0.25);
      const edge = part.rdoor.localToWorld(A.set(0.44, 0.40, 0.03)); // (the door's edge, under her hand)
      const push = root.girl.worldToLocal(edge).toArray();
      const pushing = ease(t, cues.leave + 0.12, cues.leave + 0.36) * (1 - ease(t, cues.leave + 0.95, cues.leave + 1.2));
      reach('girlL', mix(mix([0.10, 0.05, 0.075], [0.125 + 0.03 * Math.sin(TAU * 2.1 * t), 0.225, 0.07], hello), push, pushing));
      reach('girlR', [-0.10, 0.05, 0.075]);
    }
    if (now === 'leave') {
      captain({ at: [R - 0.04, 0.13, -0.40], yaw: -0.45 }, [0.05, -0.12], 0.6);
      const nod = ease(t, cues.leave + 1.5, cues.leave + 1.9);
      capHands([-0.145, lerp(0.12, 0.16, nod), 0.14], [0.20, 0.13, 0.13]);
      talk = 1;
    }
    blind = 1.12;
    part.shadowArm.rotation.z = -0.10 + 0.26 * wave;
    mid = [R - 0.72, 0.48];
  } else if (now === 'child') {
    // Everything else stops, and she sings it by herself, to us. He's still waving, behind her.
    tint = NIGHT;
    key = 0.58;
    out = [0.12, 0.15, 0.27];
    blind = 1.12;
    shadow = true;
    lamp = [R - 0.16, 0.74, -0.14, 0.75];
    part.bolt.position.x += 0.046;
    part.shadowArm.rotation.z = -0.10 + 0.26 * Math.sin(TAU * 0.92 * t + 0.4);
    const open = sings(t, cues.solo);
    const last = ease(t, cues.blind - 0.65, cues.blind - 0.25); // (her chin comes up for the last note)
    put('girl', { at: [R - 0.30, FLOOR, -0.50], yaw: 0.14, roll: 0.045 * Math.sin(t * 2.1), y: 0.004 * Math.sin(t * 4.2) });
    head('girl', -0.03 - 0.05 * open - 0.09 * last, -0.02 + 0.05 * drift(t, 3), 0.08 * Math.sin(t * 2.1 + 0.6));
    jaw('girl', 0.10 + 0.95 * open);
    // (her hands together, as she was taught)
    both('girl', [-0.020, 0.088 + 0.010 * open, 0.128], [0.020, 0.088 + 0.010 * open, 0.128]);
    mid = [R - 0.46, 0.45];
  } else if (now === 'blind') {
    // He's still waving. Then he isn't; and he's still there.
    tint = NIGHT;
    key = 0.50;
    out = [0.12, 0.15, 0.27];
    blind = 1.15;
    shadow = true;
    part.bolt.position.x += 0.046;
    const stop = ease(into, 0.16, 0.50); // (on the note that comes after her)
    part.shadowArm.rotation.z = lerp(-0.10 + 0.26 * Math.sin(TAU * 0.92 * t + 0.4), -0.02, stop);
    part.shadowArm.position.x -= 0.012 * stop;
    mid = [R - 0.76, 0.55];
  } else {
    // Well done, everybody. A car comes. It's him.
    const come = now === 'soon' ? into : -1;
    const here = come >= COME;
    tint = [0.60, 0.68, 1.0];
    key = 0.74;
    deep = 0.80;
    lamp = [-0.10, 0.74, -0.34, 1.1];
    captain({ yaw: 0.05 * drift(t, 3) }, [0, 0], here ? 0 : 1);
    const nod = 0.5 + 0.5 * Math.sin(t * 4.4);
    capHands([-0.20, here ? 0.14 : 0.17 + 0.02 * nod, 0.14], [0.20, 0.14, 0.14]);
    talk = here ? 0 : now === 'good' ? 1 : come < 0.8 ? 1 : 0;
    CHILDREN.forEach((k, i) => {
      const side = i ? 1 : -1;
      const stop = ease(come, 0.30 + 0.12 * i, 0.62 + 0.12 * i);
      put(k, { x: side * 0.02, y: 0.012 * Math.abs(Math.sin(t * 4.6 + i)) * (1 - stop), roll: 0.06 * Math.sin(t * 2.5 + i) * (1 - stop) });
      head(k, 0.02 * (1 - stop), side * -0.12 * (1 - stop), 0.05 * Math.sin(t * 2.2 + i) * (1 - stop));
      clap(k, i, 1);
      if (stop > 0) both(k, mix(arm[`${k}R`].hand.toArray(), [-0.095, 0.045, 0.075], stop), mix(arm[`${k}L`].hand.toArray(), [0.095, 0.045, 0.075], stop));
      smile(k, 0.2);
    });
    if (come >= 0) beam = [lerp(-2.2, 2.0, come / 0.95), 2.1 * (1 - ease(come, 0.9, 1.0))];
    if (here) {
      const since = come - COME;
      const flare = Math.exp(-since * 5.5);
      key = 1.0 + 1.6 * flare;
      tint = mix([0.92, 0.96, 1.06], [1.1, 1.1, 1.05], flare);
      put('man', { at: [0.33, -0.14, 0.98], yaw: -0.16 }); // (to one side: the Captain's face is over his shoulder)
      head('man', 0.03, 0, 0.12 * ease(since, 0.55, 1.25));
      const hold = ease(since, 0.25, 1.05);
      reach('man', mix([-0.185, -0.02, 0.10], [-0.070, 0.150, 0.34], hold));
    }
  }

  if (root.man.visible && now !== 'soon') reach('man', [-0.18, -0.09, 0.05]); // (by his side)
  if (talk) jaw('cap', flap(t, 3.7, 2));

  // His face, and his strings: straight up from what they're tied to, drawing in a little.
  const slack = slackAt(t, cues);
  if (root.cap.visible) {
    const f = faceAt(t, cues);
    for (const [n, side] of [['R', -1], ['L', 1]]) {
      const open = clamp(f.lid, 0, 1.2) * (1 - f.shut[n]);
      const low = Math.max(f.low * 0.62, f.shut[n]);
      part[`capLid${n}`].rotation.x = -LID * open;
      part[`capLow${n}`].rotation.x = LOW * (1 - low);
      part[`capEye${n}`].rotation.set(-0.30 * f.look[1], 0.34 * f.look[0], 0);
      const b = part[`capBrow${n}`];
      b.position.copy(home[`capBrow${n}`]);
      b.position.y += 0.013 * f.up - 0.005 * f.shut[n] + 0.003 * f.worry;
      b.position.z += 0.004 * f.up;
      b.rotation.z = side * -0.46 * f.worry;
    }
    root.cap.updateWorldMatrix(true, true);
    const stage = root.cap.parent;
    for (const { on, m } of s.strings) {
      const [what, where] = on;
      if (what === 'hand') root.cap.localToWorld(A.copy(arm[`cap${where}`].hand));
      else (what === 'head' ? part.capHead : root.cap).localToWorld(A.set(...where));
      m.position.copy(stage.worldToLocal(A));
      B.set(root.cap.position.x + (m.position.x - root.cap.position.x) * 0.55, FLY, root.cap.position.z + (m.position.z - root.cap.position.z) * 0.3).sub(m.position);
      if (what === 'hand' && where === 'R' && slack > 0) hang(s.loose, m.position, B, slack);
      m.scale.set(1, B.length(), 1);
      m.quaternion.setFromUnitVectors(C.set(0, 1, 0), B.normalize());
    }
  }
  for (const { on, m } of s.strings) m.visible = root.cap.visible && !(slack > 0 && on[0] === 'hand' && on[1] === 'R');
  s.loose.visible = root.cap.visible && slack > 0;

  // Their stars: one for doing as they were told; and then a great many.
  const lots = now === 'good' || now === 'soon';
  for (const k of CHILDREN) {
    const u = t - starAt(k, cues);
    part[`${k}Star`].visible = u > 0;
    if (u > 0) part[`${k}Star`].scale.setScalar(pop(u));
    part[`${k}Stars`].visible = part[`${k}StarsH`].visible = lots;
  }
  part.rain.position.copy(home.rain);
  part.rain.position.y -= (t * 1.15) % 0.2;
  part.minute.rotation.z = -TAU * clock;
  part.hour.rotation.z = (-TAU * clock) / 12;
  part.shadow.visible = part.shadowArm.visible = shadow;
  // (Nothing's drawn that can't be in the shot.)
  part.out.visible = part.rdoor.visible = part.shade.visible = part.hour.visible = part.minute.visible = indoors;
  part.door.visible = part.glow.visible = !indoors;

  const g0 = root.cap.parent.getWorldPosition(B);
  light.uKey.value = key;
  light.uTint.value.setRGB(tint[0], tint[1] * (1 - 0.62 * red), tint[2] * (1 - 0.72 * red));
  light.uMid.value.set(g0.x + mid[0], g0.y + mid[1], g0.z);
  light.uLamp.value.set(g0.x + lamp[0], g0.y + lamp[1], g0.z + lamp[2], lamp[3]);
  light.uDeep.value = deep;
  light.uBeam.value.set(g0.x + beam[0], beam[1]);
  own.glow.color.setRGB(porch * lerp(1.25, 1.2, red), porch * lerp(1.12, 0.5, red), porch * lerp(0.9, 0.3, red));
  const lit = now === 'lights' ? lerp(0.40, 1.25, 1 - ease(into, 0.55, 1.35)) : now === 'bed' ? 0.9 : now === 'pane' || now === 'grandma' ? 1.2 : 0.34;
  own.shade.color.setRGB(lit, lit * 0.93, lit * 0.84);
  own.blind.color.setRGB(blind, blind * 0.88, blind * 0.66);
  own.shadow.color.setScalar(0.9);
  own.out.color.setRGB(...out);
  own.rain.color.setRGB(...mix(out, [1, 1, 1], 0.25));
  const b = 0.32 + 2.3 * talkLight(t, talk);
  own.capBulb.color.setRGB(b, b * 0.92, b * 0.68);
}
