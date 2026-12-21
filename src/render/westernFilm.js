// "The Ranger Falls Down" (Dec 21; Aaron's idea and picks, docs/NEWS_PLAN.md): the Western the greys made themselves,
// broadcast over Tri-State 6 as Part One ends (cutscene western.finale). An old Technicolor picture shot on a table:
// painted backdrops with two suns, cardboard fronts, models on strings, the staring donkey for a horse (it never
// moves: the scenery's cranked past it). The dogfight as they tell it, then the duel at the plane as they tell it:
// Tom's a park ranger, so he's the town's Ranger, under an enormous star, and he loses.
//
// One group (the actor kind 'western'), its four sets side by side along x (SETS), only the one being filmed drawn.
// Everything in it is a function of the film's time (userData.film(t), t from the take's start), so its beats sit on
// Aaron's timestamps for the narrator's words (FILM) whatever the frame rate, and a skip or a replay can't drift.
// Unlit and fog-free: its colours are its own, shaded by a key light that goes with the camera.
//
// Set space: x right, y up, z toward the camera (the cutscene's frame has z the other way).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFigure, buildBones } from './figureKit.js';
import { alienSpec } from './alienModel.js';
import { ANIMALS } from './barnAnimals.js';
import { PosedFigure } from './PosedFigure.js';

// The narrator's words: seconds into western.mp3 (Aaron's timestamps).
export const FILM = {
  howdy: 4, wagon: 14, bird: 20, horse: 26.8, milk: 31.8, milkFor: 33, ranger: 38, star: 41, county: 46, miles: 51,
  measured: 52.6, drew: 55, faster: 56, remember: 59, falls: 62, fallsAgain: 68, ours: 73, end: 76, soon: 81,
};
// Where each set stands along x, and when it's filmed.
export const SETS = { desert: 0, ride: 40, saloon: 80, street: 120 };
export function setAt(t) {
  return t < FILM.horse ? 'desert' : t < FILM.milk ? 'ride' : t < FILM.ranger ? 'saloon' : 'street';
}

const PAL = {
  sky: ['#0b6fb4', '#28a8cc', '#ffd9a0', '#ff9a4a'],
  mesa: ['#c8481e', '#a2301a', '#7c2016'],
  sand: '#e08a34',
  wood: 0x9a4a20,
};
// The donkey's coat, brighter than the barn's (config.barnAnimals).
const DONKEY = { coat: 0x9c8878, belly: 0xc8b8a4, muzzle: 0xd8ccba, leg: 0x7a685a, hoof: 0x2a2018, mane: 0x3a2a20, eyes: 0x0c0a08, eyeRing: 0xe4dac8, earIn: 0xc89a90 };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
// 0 to 1 between a and b, eased.
export function ease(t, a, b) {
  const k = clamp01((t - a) / Math.max(1e-6, b - a));
  return k * k * (3 - 2 * k);
}

// ---- the figures ---------------------------------------------------------------------------------

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const tmp = { s: V(), t: V(), d: V(), p: V(), e: V(), r: V(), q: Q() };

// A grey, unlit, posed by hand: bones set outright, arms by reaching for a point.
class Player {
  constructor(alien, kit, colours, parent, material) {
    const { geometry, joints } = buildFigure(alienSpec({ ...alien, colours: { ...alien.colours, ...colours } }, kit));
    const { root, bones, list } = buildBones(joints);
    this.geometry = geometry;
    this.bones = bones;
    this.root = root;
    this.mesh = new THREE.SkinnedMesh(geometry, material);
    this.mesh.add(root);
    this.mesh.bind(new THREE.Skeleton(list));
    this.mesh.frustumCulled = false;
    this.rest = root.position.clone();
    parent.add(this.mesh);
  }

  // Stand it at x, y, z facing (radians, 0 toward the camera), every joint straight.
  stand(x, y, z, facing) {
    this.mesh.visible = true;
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(0, facing, 0);
    for (const b of Object.values(this.bones)) b.rotation.set(0, 0, 0);
    this.root.position.copy(this.rest);
  }

  set(bone, x = 0, y = 0, z = 0) {
    this.bones[bone].rotation.set(x, y, z);
  }

  // Put a hand ('R' | 'L') on a point in the set, its elbow out toward pole (set space).
  reach(side, x, y, z, pole = [0, -1, 0]) {
    const sh = this.bones[`shoulder${side}`];
    const el = this.bones[`elbow${side}`];
    const wr = this.bones[`wrist${side}`];
    this.mesh.updateWorldMatrix(true, true);
    const parent = this.mesh.parent;
    const s = sh.getWorldPosition(tmp.s);
    const to = parent.localToWorld(tmp.t.set(x, y, z));
    const l1 = el.position.length();
    const l2 = wr.position.length();
    const d = tmp.d.copy(to).sub(s);
    const dist = Math.min(l1 + l2 - 0.002, Math.max(Math.abs(l1 - l2) + 0.002, d.length()));
    d.normalize();
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = tmp.p.set(...pole);
    p.addScaledVector(d, -p.dot(d)).normalize();
    const elbow = tmp.e.copy(s).addScaledVector(d, a).addScaledVector(p, h);
    const hand = tmp.r.copy(s).addScaledVector(d, dist);
    aim(sh, el.position, elbow.clone().sub(s));
    sh.updateWorldMatrix(false, true);
    aim(el, wr.position, hand.sub(elbow));
    el.updateWorldMatrix(false, true);
  }

  // Where a hand's palm is, in set space.
  palm(side, out) {
    this.mesh.updateWorldMatrix(true, true);
    out.set(0, -0.07, 0.01).applyMatrix4(this.bones[`wrist${side}`].matrixWorld);
    return this.mesh.parent.worldToLocal(out);
  }
}

// Turn a bone so the child at rest (its own offset) lies along a world direction.
function aim(bone, rest, dir) {
  bone.parent.getWorldQuaternion(tmp.q).invert();
  const want = dir.normalize().applyQuaternion(tmp.q);
  bone.quaternion.setFromUnitVectors(rest.clone().normalize(), want);
}

// ---- the paint shop ------------------------------------------------------------------------------

// An unlit material shaded by a key light up and to the left of the camera, as a studio picture is lit.
function filmMaterial(opts = {}) {
  const m = new THREE.MeshBasicMaterial({ fog: false, vertexColors: true, ...opts });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vKey;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_SKINNING\nvec3 keyN = normalize( normalMatrix * objectNormal );\n#else\nvec3 keyN = normalize( normalMatrix * normal );\n#endif\nvKey = 0.62 + 0.46 * max( 0.0, dot( keyN, normalize( vec3( -0.45, 0.6, 0.66 ) ) ) ) + 0.22 * pow( max( 0.0, dot( keyN, normalize( vec3( 0.9, 0.25, -0.2 ) ) ) ), 2.0 );');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vKey;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vKey;');
  };
  m.customProgramCacheKey = () => 'western-film';
  return m;
}

// Geometry in one colour, ready to merge.
function part(g, hex, x = 0, y = 0, z = 0, turn = null) {
  const out = g.index ? g.toNonIndexed() : g;
  if (out !== g) g.dispose();
  out.deleteAttribute('uv');
  if (turn) out.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
  out.translate(x, y, z);
  const c = new THREE.Color(hex);
  const n = out.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(col, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
const box = (w, h, d, hex, x, y, z, turn) => part(new THREE.BoxGeometry(w, h, d), hex, x, y, z, turn);
const cyl = (r0, r1, h, hex, x, y, z, turn, n = 14) => part(new THREE.CylinderGeometry(r0, r1, h, n), hex, x, y, z, turn);
const ball = (r, hex, x, y, z, s = [1, 1, 1]) => part(new THREE.SphereGeometry(r, 16, 12).scale(...s), hex, x, y, z);

// The desert, painted: the sky down through turquoise to orange, two suns, mesas. seed shifts it about; suns: false
// for a strip that rolls (they'd go by).
function paintDesert(g, w, h, { suns = true, horizon = 0.72, seed = 0 } = {}) {
  const sky = g.createLinearGradient(0, 0, 0, h * horizon);
  PAL.sky.forEach((c, i) => sky.addColorStop([0, 0.45, 0.82, 1][i], c));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const r = (i) => {
    const s = Math.sin((i + seed) * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  // Brushwork: long flat strokes through the sky.
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `rgba(255, 255, 255, ${0.02 + r(i) * 0.05})`;
    g.fillRect(r(i + 9) * w - 60, r(i + 31) * h * horizon, 60 + r(i + 5) * 220, 2 + r(i + 7) * 6);
  }
  if (suns) {
    for (const [x, y, rad] of [[0.36, 0.37, 0.07], [0.655, 0.34, 0.04]]) {
      const glow = g.createRadialGradient(x * w, y * h, 0, x * w, y * h, rad * h * 2.6);
      glow.addColorStop(0, 'rgba(255, 244, 170, 0.85)');
      glow.addColorStop(1, 'rgba(255, 220, 120, 0)');
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h * horizon);
      g.fillStyle = '#fff3a8';
      g.beginPath();
      g.arc(x * w, y * h, rad * h, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Clouds: fat, flat-bottomed.
  for (let i = 0; i < 6; i++) {
    const x = ((i + 0.3 + r(i + 3) * 0.4) / 6) * w;
    const y = h * (0.12 + r(i + 11) * 0.3);
    const s = h * (0.03 + r(i + 17) * 0.025);
    g.fillStyle = 'rgba(255, 238, 214, 0.92)';
    g.beginPath();
    for (const [dx, dy, k] of [[-1.6, 0, 0.8], [-0.5, -0.5, 1.1], [0.7, -0.2, 1], [1.7, 0.1, 0.7]]) g.arc(x + dx * s, y + dy * s, s * k, Math.PI, 0);
    g.fill();
  }
  // Mesas, three rows, nearer ones darker; the tops lit.
  for (let row = 0; row < 3; row++) {
    const base = h * (horizon + row * 0.035);
    for (let i = 0; i < 6; i++) {
      const x = ((i + r(i + row * 13)) / 6) * w;
      const mw = w * (0.05 + r(i + row * 7 + 2) * 0.09);
      const mh = h * (0.05 + r(i + row * 5 + 4) * 0.12) * (1 - row * 0.25);
      g.fillStyle = PAL.mesa[row];
      for (const ox of [-w, 0, w]) {
        g.beginPath();
        g.moveTo(x + ox - mw * 0.75, base);
        g.lineTo(x + ox - mw * 0.5, base - mh);
        g.lineTo(x + ox + mw * 0.46, base - mh * 0.97);
        g.lineTo(x + ox + mw * 0.8, base);
        g.fill();
      }
      g.fillStyle = 'rgba(255, 170, 90, 0.5)';
      for (const ox of [-w, 0, w]) g.fillRect(x + ox - mw * 0.5, base - mh, mw * 0.95, h * 0.009);
    }
  }
  const sand = g.createLinearGradient(0, h * horizon, 0, h);
  sand.addColorStop(0, '#f0a448');
  sand.addColorStop(1, PAL.sand);
  g.fillStyle = sand;
  g.fillRect(0, h * (horizon + 0.07), w, h);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = i % 2 ? 'rgba(150, 60, 20, 0.14)' : 'rgba(255, 214, 140, 0.2)';
    g.fillRect(r(i + 41) * w, h * (horizon + 0.08 + r(i + 43) * 0.2), 40 + r(i) * 160, 2 + r(i + 1) * 3);
  }
}

// A cardboard front: planks, windows, a door, its false top and its sign (spelt their way).
function paintFront(g, w, h, { sign, color, dark, trim }) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = color;
  g.fillRect(0, h * 0.06, w, h);
  g.fillStyle = dark;
  for (let y = h * 0.06; y < h; y += h * 0.045) g.fillRect(0, y, w, 2);
  g.fillStyle = trim;
  g.fillRect(0, h * 0.06, w, h * 0.028);
  g.fillRect(0, h * 0.36, w, h * 0.02);
  g.fillRect(0, h * 0.06, w * 0.03, h);
  g.fillRect(w * 0.97, h * 0.06, w * 0.03, h);
  // The sign.
  g.fillStyle = '#fff0c8';
  g.fillRect(w * 0.08, h * 0.13, w * 0.84, h * 0.19);
  g.strokeStyle = '#5a1410';
  g.lineWidth = 5;
  g.strokeRect(w * 0.08 + 6, h * 0.13 + 6, w * 0.84 - 12, h * 0.19 - 12);
  g.fillStyle = '#a81c14';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = h * 0.13;
  do {
    g.font = `${size}px Rye, Rockwell, Georgia, serif`;
    size *= 0.94;
  } while (g.measureText(sign).width > w * 0.74 && size > 8);
  g.fillText(sign, w / 2, h * 0.23);
  // Windows and a door.
  for (const x of [0.1, 0.68]) {
    g.fillStyle = trim;
    g.fillRect(w * x - 5, h * 0.48 - 5, w * 0.22 + 10, h * 0.24 + 10);
    g.fillStyle = '#ffd86a';
    g.fillRect(w * x, h * 0.48, w * 0.22, h * 0.24);
    g.fillStyle = trim;
    g.fillRect(w * (x + 0.1), h * 0.48, w * 0.02, h * 0.24);
    g.fillRect(w * x, h * 0.59, w * 0.22, h * 0.015);
  }
  g.fillStyle = '#4a1a0c';
  g.fillRect(w * 0.39, h * 0.46, w * 0.22, h * 0.54);
  g.fillStyle = trim;
  g.fillRect(w * 0.41, h * 0.56, w * 0.085, h * 0.26);
  g.fillRect(w * 0.505, h * 0.56, w * 0.085, h * 0.26);
}

// The saloon behind him: the swing doors with the desert in them, a piano, patrons painted flat (greys, all in hats).
function paintSaloon(g, w, h) {
  const wall = g.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#7a1c18');
  wall.addColorStop(1, '#a83a20');
  g.fillStyle = wall;
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += w / 26) {
    g.fillStyle = 'rgba(255, 180, 90, 0.10)';
    g.fillRect(x, 0, w / 52, h * 0.62);
  }
  g.fillStyle = '#5a2410';
  g.fillRect(0, h * 0.62, w, h);
  g.fillStyle = '#e8b04a';
  g.fillRect(0, h * 0.615, w, 7);
  // The doors.
  g.fillStyle = '#28a8cc';
  g.fillRect(w * 0.42, h * 0.16, w * 0.16, h * 0.7);
  g.fillStyle = '#ff9a4a';
  g.fillRect(w * 0.42, h * 0.5, w * 0.16, h * 0.36);
  g.fillStyle = '#7a3a18';
  for (const x of [0.425, 0.503]) {
    g.fillRect(w * x, h * 0.4, w * 0.072, h * 0.34);
    g.fillStyle = '#4e220e';
    for (let i = 0; i < 6; i++) g.fillRect(w * (x + 0.01), h * (0.43 + i * 0.05), w * 0.052, 4);
    g.fillStyle = '#7a3a18';
  }
  // Patrons at tables, every one the same grey.
  for (const x of [0.12, 0.25, 0.73, 0.88]) {
    g.fillStyle = '#b8b29c';
    g.beginPath();
    g.ellipse(w * x, h * 0.44, w * 0.028, h * 0.06, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#101018';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(w * (x + s * 0.011), h * 0.45, w * 0.009, h * 0.016, s * 0.5, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#2458a8';
    g.fillRect(w * (x - 0.025), h * 0.5, w * 0.05, h * 0.16);
    g.fillStyle = '#e8c06a';
    g.fillRect(w * (x - 0.045), h * 0.385, w * 0.09, h * 0.018);
    g.fillRect(w * (x - 0.022), h * 0.335, w * 0.044, h * 0.055);
    g.fillStyle = '#8a4018';
    g.beginPath();
    g.ellipse(w * x, h * 0.67, w * 0.075, h * 0.032, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.fillRect(w * (x - 0.01), h * 0.6, w * 0.018, h * 0.06); // everyone's on milk
  }
}

// ---- the props -----------------------------------------------------------------------------------

// A cowboy hat (its brim curled at the sides) or the Ranger's campaign hat (flat brim, a pinched peak): its brim's
// middle at the origin.
function hatGeometry(kind, hex, band) {
  const brim = new THREE.CylinderGeometry(kind === 'cowboy' ? 0.27 : 0.25, kind === 'cowboy' ? 0.27 : 0.25, 0.014, 36, 1);
  const p = brim.attributes.position;
  if (kind === 'cowboy') for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) / 0.27) ** 2 * 0.085 - (p.getZ(i) / 0.27) ** 2 * 0.02);
  brim.computeVertexNormals();
  const crown = kind === 'cowboy' ? new THREE.CylinderGeometry(0.105, 0.135, 0.17, 24) : new THREE.CylinderGeometry(0.045, 0.135, 0.18, 4);
  if (kind !== 'cowboy') crown.rotateY(Math.PI / 4);
  // Its lining shows when it's off his head and upside down.
  return mergeGeometries([part(brim, hex), part(crown, hex, 0, 0.09, 0), cyl(0.137, 0.14, 0.03, band, 0, 0.042, 0, null, 24), cyl(0.12, 0.12, 0.004, 0xc83020, 0, -0.007, 0, null, 24)]);
}

function starGeometry(r, hex) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.45 : r;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k);
  }
  const parts = [part(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }), hex)];
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
    parts.push(ball(r * 0.12, hex, Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, 0.01));
  }
  return mergeGeometries(parts);
}

// A six-shooter along +z from its grip.
function gunGeometry() {
  return mergeGeometries([
    cyl(0.013, 0.013, 0.24, 0xc8ccd4, 0, 0.03, 0.17, [Math.PI / 2, 0, 0]),
    cyl(0.03, 0.03, 0.075, 0xaab0ba, 0, 0.022, 0.05, [Math.PI / 2, 0, 0]),
    box(0.03, 0.12, 0.045, 0xe8dcc0, 0, -0.04, -0.005, [0.35, 0, 0]),
  ]);
}

function saucerGeometry() {
  const pts = [[0, -0.12], [0.3, -0.1], [0.62, -0.015], [0.62, 0.015], [0.32, 0.1], [0, 0.12]].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [part(new THREE.LatheGeometry(pts, 36), 0xd4d8e2), ball(0.23, 0x58d8d0, 0, 0.1, 0, [1, 0.8, 1])];
  for (let i = 0; i < 10; i++) parts.push(ball(0.035, i % 2 ? 0xff3a1c : 0xffd83a, Math.cos((i * Math.PI) / 5) * 0.5, 0.045, Math.sin((i * Math.PI) / 5) * 0.5));
  const hat = hatGeometry('cowboy', 0x7a3a14, 0xd02818);
  hat.scale(0.62, 0.62, 0.62).translate(0, 0.28, 0);
  parts.push(hat);
  return mergeGeometries(parts);
}

// A tin aeroplane, its nose along -x, its propeller apart.
function planeGeometry() {
  return mergeGeometries([
    cyl(0.1, 0.05, 0.95, 0x4a7a30, 0, 0, 0, [0, 0, Math.PI / 2], 16),
    ball(0.1, 0xd02818, -0.48, 0, 0),
    box(0.24, 0.025, 1.35, 0x5a8c3a, -0.12, 0.05, 0),
    box(0.14, 0.02, 0.46, 0x5a8c3a, 0.42, 0.02, 0),
    box(0.15, 0.2, 0.02, 0xd02818, 0.42, 0.1, 0),
    ball(0.075, 0x9ae0f0, -0.12, 0.1, 0, [1.3, 0.8, 0.8]),
  ]);
}

// A bang: a yellow star with a red one behind it.
function bangGeometry(r) {
  const flat = (k, hex, z) => {
    const s = new THREE.Shape();
    for (let i = 0; i < 18; i++) {
      const a = (i * Math.PI) / 9;
      const d = r * k * (i % 2 ? 0.55 : 1);
      s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d);
    }
    return part(new THREE.ShapeGeometry(s), hex, 0, 0, z);
  };
  return mergeGeometries([flat(1, 0xe02a10, 0), flat(0.7, 0xffe03a, 0.01)]);
}

function cactusGeometry() {
  const g = 0x2c8a3e;
  return mergeGeometries([
    cyl(0.1, 0.12, 1.2, g, 0, 0.6, 0), ball(0.1, g, 0, 1.2, 0),
    cyl(0.06, 0.06, 0.3, g, -0.2, 0.62, 0, [0, 0, Math.PI / 2]), cyl(0.06, 0.06, 0.35, g, -0.35, 0.8, 0), ball(0.06, g, -0.35, 0.98, 0), ball(0.06, g, -0.35, 0.62, 0),
    cyl(0.055, 0.055, 0.26, g, 0.18, 0.45, 0, [0, 0, Math.PI / 2]), cyl(0.055, 0.055, 0.3, g, 0.3, 0.6, 0), ball(0.055, g, 0.3, 0.75, 0), ball(0.055, g, 0.3, 0.45, 0),
  ]);
}

// ---- the picture ---------------------------------------------------------------------------------

// cfg: the game's config (aliens.grey).
export function buildWesternFilm(cfg) {
  const group = new THREE.Group();
  const trash = [];
  const keep = (x) => {
    trash.push(x);
    return x;
  };
  const mat = keep(filmMaterial());
  const matBoth = keep(filmMaterial({ side: THREE.DoubleSide }));
  const sets = {};
  for (const [name, x] of Object.entries(SETS)) {
    sets[name] = new THREE.Group();
    sets[name].position.x = x;
    group.add(sets[name]);
  }
  const add = (set, geometry, x = 0, y = 0, z = 0, material = mat) => {
    const m = new THREE.Mesh(keep(geometry), material);
    m.position.set(x, y, z);
    set.add(m);
    return m;
  };
  // A painted canvas on a flat; one with lettering is painted again once its font is in.
  const repaint = [];
  const flat = (set, w, h, px, py, paint, x, y, z, turn = 0, opts = {}, lettered = false) => {
    const c = document.createElement('canvas');
    c.width = px;
    c.height = py;
    const map = keep(new THREE.CanvasTexture(c));
    map.colorSpace = THREE.SRGBColorSpace;
    const draw = () => {
      paint(c.getContext('2d'), px, py);
      map.needsUpdate = true;
    };
    draw();
    if (lettered) repaint.push(draw);
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, h)), keep(new THREE.MeshBasicMaterial({ map, fog: false, side: THREE.DoubleSide, ...opts })));
    m.position.set(x, y, z);
    m.rotation.y = turn;
    set.add(m);
    return m;
  };
  const sand = (set, w, d, z = 0) => {
    const m = add(set, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), 0, 0, z, keep(new THREE.MeshBasicMaterial({ color: 0xe8963e, fog: false })));
    return m;
  };
  const string = (set, x, y, z) => add(set, cyl(0.004, 0.004, 6, 0xf4ecd8, 0, 3, 0, null, 5), x, y, z);

  // ---- the desert: the titles, the dogfight
  const A = sets.desert;
  flat(A, 20, 11, 1400, 770, (g, w, h) => paintDesert(g, w, h), 0, 3.6, -4.5);
  sand(A, 22, 9, -0.5);
  const mesa = (x, w, h, z, hex) => {
    const s = new THREE.Shape([[-0.6, 0], [-0.45, 1], [0.42, 0.96], [0.62, 0]].map(([a, b]) => new THREE.Vector2(a * w, b * h)));
    add(A, part(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), hex), x, 0, z);
  };
  mesa(-2.9, 2.2, 1.75, -2.6, 0xc8481e);
  mesa(2.7, 2.6, 1.3, -2.4, 0xb23a1a);
  const cactus = cactusGeometry();
  add(A, cactus, -2.5, 0, -0.7);
  add(A, cactus.clone(), 2.9, 0, -0.3).scale.setScalar(0.8);
  const saucer = add(A, saucerGeometry());
  const saucerString = string(A);
  const tin = add(A, planeGeometry());
  const tinString = string(A);
  const prop = add(A, mergeGeometries([box(0.015, 0.42, 0.05, 0x3a2414, 0, 0, 0)]));
  const bangs = [add(A, bangGeometry(0.3)), add(A, bangGeometry(0.42)), add(A, bangGeometry(0.34))];
  const ray = add(A, cyl(0.03, 0.03, 1, 0x5cff6a, 0, 0, 0, [0, 0, Math.PI / 2], 8));
  // The hand that puts the saucer straight: a grey's, down from above the picture.
  const hand = add(A, mergeGeometries([
    cyl(0.045, 0.055, 2.4, 0xb8b29c, 0, 1.36, 0), ball(0.075, 0xb8b29c, 0, 0.13, 0),
    cyl(0.02, 0.014, 0.24, 0xb8b29c, -0.06, 0, 0, [0, 0, -0.18]), cyl(0.02, 0.014, 0.27, 0xb8b29c, 0, -0.02, 0.02), cyl(0.02, 0.014, 0.24, 0xb8b29c, 0.06, 0, 0, [0, 0, 0.18]),
  ]));

  // ---- the ride: the scenery on a roll
  const Bs = sets.ride;
  const roll = flat(Bs, 7, 3.5, 2048, 512, (g, w, h) => paintDesert(g, w, h, { suns: false, horizon: 0.62, seed: 5 }), 0, 1.75, -1.4);
  roll.material.map.wrapS = THREE.RepeatWrapping;
  roll.material.map.repeat.x = 0.5;
  add(Bs, new THREE.PlaneGeometry(18, 9), 0, 4, -2.6, keep(new THREE.MeshBasicMaterial({ color: 0x241428, fog: false }))); // the studio's dark, past the roll
  add(Bs, new THREE.PlaneGeometry(18, 8).rotateX(-Math.PI / 2), 0, 0, 0, keep(new THREE.MeshBasicMaterial({ color: 0x6a4028, fog: false })));
  add(Bs, box(6.6, 0.02, 1.9, 0xe8963e, 0, 0.01, 0.1));
  for (const x of [-3.55, 3.55]) add(Bs, mergeGeometries([cyl(0.14, 0.14, 3.7, 0xc88a48, 0, 1.85, 0), cyl(0.2, 0.2, 0.08, PAL.wood, 0, 3.66, 0), box(0.6, 0.1, 0.6, PAL.wood, 0, 0.05, 0)]), x, 0, -1.4);
  const crank = add(Bs, mergeGeometries([box(0.05, 0.34, 0.05, 0x4a4e58, 0, 0.17, 0), cyl(0.03, 0.03, 0.2, 0xd02818, 0, 0.34, 0.1, [Math.PI / 2, 0, 0])]), 3.55, 1.0, -1.2);

  // ---- the saloon: from behind the bar
  const C = sets.saloon;
  flat(C, 7, 3.6, 1400, 720, paintSaloon, 0, 1.55, -2.6);
  add(C, mergeGeometries([box(5, 0.08, 0.55, 0x8a3a16, 0, 0.92, 0.42), box(5, 0.03, 0.03, 0xf0c050, 0, 0.965, 0.7)]));
  const glass = add(C, mergeGeometries([cyl(0.05, 0.042, 0.15, 0xfffef6, 0, 0.075, 0), cyl(0.056, 0.048, 0.19, 0xb8e4f0, 0, 0.095, 0)]), 0, 0, 0, keep(filmMaterial({ transparent: true, opacity: 0.86 })));
  const pour = add(C, cyl(0.013, 0.009, 1, 0xfffef6, 0, -0.5, 0, null, 8));
  const drips = add(C, mergeGeometries([[-0.07, 0.17], [-0.02, 0.1], [0.045, 0.22], [0.085, 0.12]].map(([x, l]) => cyl(0.011, 0.014, l, 0xfffef6, x, -l / 2, 0, null, 8))));

  // ---- the street
  const D = sets.street;
  flat(D, 22, 9, 1400, 580, (g, w, h) => paintDesert(g, w, h, { seed: 2 }), 0, 3.0, -4.6);
  flat(D, 14, 9, 900, 580, (g, w, h) => paintDesert(g, w, h, { seed: 8, suns: false }), 8.6, 3.0, 0, -Math.PI / 2);
  flat(D, 14, 9, 900, 580, (g, w, h) => paintDesert(g, w, h, { seed: 12, suns: false }), -8.6, 3.0, 0, Math.PI / 2);
  sand(D, 20, 14, 1);
  const front = (x, w, h, spec) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0, -2.3);
    D.add(pivot);
    const m = flat(pivot, w, h, 400, Math.round((400 * h) / w), (g, cw, ch) => paintFront(g, cw, ch, spec), 0, h / 2, 0, 0, { transparent: true, alphaTest: 0.5 }, true);
    // A prop at its back, for when it goes over.
    add(pivot, box(0.06, h * 0.9, 0.06, PAL.wood, 0, h * 0.4, -0.35, [-0.5, 0, 0]));
    return { pivot, m };
  };
  front(-4.7, 2.3, 2.7, { sign: 'SALOON', color: '#b8301c', dark: '#7a1c12', trim: '#ffe0a0' });
  front(-2.2, 2.2, 2.4, { sign: 'MORE SALOON', color: '#2a7a98', dark: '#1a4e66', trim: '#fff0c8' });
  const jail = front(0.4, 2.4, 2.8, { sign: 'BANK (MONEY)', color: '#d89a28', dark: '#a06a18', trim: '#7a1c12' });
  front(2.9, 2.2, 2.4, { sign: 'JAIL (BAD)', color: '#4a7a3a', dark: '#2e5426', trim: '#ffe0a0' });
  front(5.3, 2.2, 2.6, { sign: 'HORSES', color: '#a04a7a', dark: '#6e2c52', trim: '#ffe0a0' });
  const weed = add(D, mergeGeometries([0, 1, 2, 3, 4, 5].map((i) => part(new THREE.TorusGeometry(0.17 + (i % 3) * 0.02, 0.012, 6, 22), [0x2458c8, 0xd02818, 0xf0c050][i % 3], 0, 0, 0, [i * 0.9, i * 1.3, 0]))));
  const weedString = string(D);
  const tape = add(D, box(1, 0.012, 0.05, 0xffe03a, 0.5, 0, 0));
  const flag = flat(D, 0.46, 0.3, 230, 150, (g, w, h) => {
    g.fillStyle = '#ffe23a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c81c10';
    g.font = `${h * 0.5}px Rye, Rockwell, Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BANG', w / 2, h / 2, w * 0.86);
  }, 0, 0, 0, 0, {}, true);
  const flagStick = add(D, cyl(0.007, 0.007, 1, 0x4a2414, 0, 0, 0, [0, 0, Math.PI / 2], 6));

  // ---- the cast
  const cast = new THREE.Group();
  group.add(cast);
  const grey = { skin: 0xbdb79c, back: 0x9a9480, eyes: 0x07060c, shine: 0xffffff, slit: 0x5a5448 };
  const alien = cfg.aliens.grey;
  const hero = new Player(alien, { bandana: true, belt: true, holsters: 2, trousers: true, vest: true, boots: true }, { ...grey, bandana: 0xe01818, leather: 0x5a2410, buckle: 0xffd040, trousers: 0x2450a8, vest: 0x1a1418, boots: 0x7a2a10, spur: 0xffe070, gunWood: 0xe8dcc0 }, cast, mat);
  const ranger = new Player(alien, { belt: true, holsters: 1, trousers: true, vest: true, boots: true }, { ...grey, leather: 0x7a3a14, buckle: 0xffd040, trousers: 0xc8a050, vest: 0x2e7a34, boots: 0x5a2a10, spur: 0xc8ccd4, gunWood: 0xe8dcc0 }, cast, mat);
  const crew = new Player(alien, { suit: true }, { ...grey, suit: 0x6a38b8, suitTrim: 0x50f0e8 }, cast, mat);
  for (const p of [hero, ranger, crew]) keep(p.geometry);
  const heroHat = add(cast, hatGeometry('cowboy', 0x16121a, 0xe8c050));
  const rangerHat = add(cast, hatGeometry('ranger', 0xc89a4a, 0x5a2a10));
  const star = add(cast, starGeometry(0.2, 0xffbe1e), 0, 0, 0, matBoth);
  const guns = [add(cast, gunGeometry()), add(cast, gunGeometry())];
  const donkey = new PosedFigure({ spec: ANIMALS.donkey.spec({ colours: DONKEY }), pose: ANIMALS.donkey.pose, albedo: 1, poseRate: 1000 });
  donkey.init(Bs);
  donkey.material.dispose();
  donkey.mesh.material = mat;
  donkey.material = { color: new THREE.Color(), emissive: new THREE.Color(), dispose() {} };

  // A thing worn on a bone: at an offset in the bone's own space.
  const p0 = V();
  const q0 = Q();
  const wear = (obj, player, bone, x, y, z, turn = [0, 0, 0]) => {
    player.mesh.updateWorldMatrix(true, true);
    const b = player.bones[bone];
    obj.visible = true;
    obj.position.copy(cast.worldToLocal(p0.set(x, y, z).applyMatrix4(b.matrixWorld)));
    b.getWorldQuaternion(q0);
    cast.getWorldQuaternion(tmp.q).invert();
    obj.quaternion.setFromEuler(new THREE.Euler(...turn)).premultiply(q0).premultiply(tmp.q);
  };
  const HEAD_HAT = [0, 0.235, -0.01];
  const held = V();
  // A gun in a hand, pointing along a heading (facing, radians) and up by pitch.
  const hold = (gun, player, side, facing, pitch = 0) => {
    player.palm(side, held);
    gun.visible = true;
    gun.position.copy(held);
    gun.rotation.set(-pitch, facing, 0, 'YXZ');
    return held;
  };

  // ---- the action ----------------------------------------------------------------------------------

  const filmDesert = (t) => {
    // The sky wagon, minding its own business; then the iron bird.
    const shot = FILM.bird + 1.5;
    const down = FILM.bird + 2.5;
    const hit = ease(t, shot + 0.2, shot + 0.7);
    const fall = clamp01((t - down) / 1.0) ** 2;
    const sway = Math.sin(t * 2.1) * 0.05 + hit * (1 - fall) * Math.sin(t * 17) * 0.22;
    const right = ease(t, FILM.bird + 4.9, FILM.bird + 5.9); // the hand sets it straight
    saucer.visible = saucerString.visible = t >= FILM.wagon - 0.4;
    const sx = lerp(-5.2, -1.15, ease(t, FILM.wagon - 0.4, FILM.wagon + 3.4)) + Math.sin(t * 0.8) * 0.1 * (1 - fall);
    const sy = lerp(2.45 + Math.sin(t * 1.3) * 0.1, 0.42, fall) + Math.abs(Math.sin(clamp01((t - down - 1) / 0.5) * Math.PI)) * 0.18;
    saucer.position.set(sx, sy, 0);
    saucer.rotation.set(0, t * 0.5 * (1 - fall), sway + fall * 0.75 * (1 - right));
    saucerString.position.set(sx, sy + 0.36, 0);
    saucerString.rotation.z = -sway * 0.3;
    const cut = clamp01((t - shot - 0.9) / 0.75) ** 2; // the bird drops like a tin plane does
    tin.visible = tinString.visible = prop.visible = t >= FILM.bird - 0.6;
    const tx = lerp(5.4, 1.35, ease(t, FILM.bird - 0.6, FILM.bird + 1.2));
    const ty = lerp(2.6 + Math.sin(t * 2.7) * 0.06, 0.16, cut);
    tin.position.set(tx, ty, 0.1);
    tin.rotation.set(0.1, -0.12, Math.sin(t * 3) * 0.05 + cut * 0.5);
    prop.position.set(tx - 0.57 * Math.cos(tin.rotation.z), ty - 0.57 * Math.sin(tin.rotation.z), 0.1);
    prop.rotation.x = cut < 1 ? t * 26 : 0.6;
    tinString.position.set(tx, ty + 0.1, 0.1);
    // Bang, bang; and what the wagon sent back (the narrator doesn't mention it).
    const pop = (m, at, x, y, z, len = 0.28) => {
      const k = (t - at) / len;
      m.visible = k >= 0 && k < 1;
      m.position.set(x, y, z);
      m.scale.setScalar(0.6 + Math.sin(clamp01(k) * Math.PI) * 0.7);
      m.rotation.z = at * 3;
    };
    pop(bangs[0], shot, tx - 0.85, ty, 0.35);
    if (!bangs[0].visible) pop(bangs[0], shot + 0.4, tx - 0.85, ty, 0.35);
    pop(bangs[1], shot + 0.2, sx + 0.3, sy + 0.05, 0.6, 0.5);
    pop(bangs[2], shot + 0.8, tx, ty, 0.6, 0.45);
    ray.visible = t > shot + 0.62 && t < shot + 0.95;
    ray.position.set((sx + tx) / 2, (sy + ty) / 2, 0.05);
    ray.scale.x = Math.hypot(tx - sx, ty - sy);
    ray.rotation.z = Math.atan2(ty - sy, tx - sx);
    const dip = ease(t, FILM.bird + 4.1, FILM.bird + 4.9) - ease(t, FILM.bird + 6.0, FILM.bird + 6.7);
    hand.visible = dip > 0;
    hand.position.set(sx + 0.1, lerp(5.2, 0.72, dip), 0.25);
  };

  const filmRide = (t) => {
    const u = t - FILM.horse;
    roll.material.map.offset.x = u * 0.085; // the scenery goes by; nothing else does
    donkey.update({ active: true, x: 0, y: 0, z: 0, facing: Math.PI / 2, state: 'stare', timer: 0, look: -1.3, seed: 2 }, 1);
    donkey.mesh.material = mat;
    const jog = Math.abs(Math.sin(u * 7)) * 0.045; // he does the riding
    hero.stand(-0.06, 0.32 + jog, 0, Math.PI / 2);
    hero.set('hipL', -1.15, 0, 0.62);
    hero.set('hipR', -1.15, 0, -0.62);
    hero.set('kneeL', 1.0);
    hero.set('kneeR', 1.0);
    hero.set('spine', -0.06 + Math.sin(u * 7) * 0.03);
    hero.set('head', 0.02, -0.35 - 0.5 * ease(t, FILM.horse + 1.2, FILM.horse + 2), 0);
    hero.reach('R', 0.42, 1.12 + jog, 0.05, [0, -1, 0.4]);
    // One hand up, waving his arm about as riders do.
    hero.reach('L', -0.05 + Math.cos(u * 7) * 0.1, 1.85 + jog, -0.3 + Math.sin(u * 7) * 0.1, [0, 0, -1]);
    wear(heroHat, hero, 'head', ...HEAD_HAT, [-0.14, 0, 0]);
    // The crew, cranking it round.
    crank.rotation.z = -u * 4.2;
    const hx = 3.55 + Math.sin(u * 4.2) * 0.34;
    const hy = 1.0 + Math.cos(u * 4.2) * 0.34;
    crew.stand(3.75, 0, -0.75, -Math.PI + 0.35);
    crew.set('spine', 0.15 + Math.cos(u * 4.2) * 0.1);
    crew.reach('R', hx, hy, -1.0, [1, -0.4, 0]);
    crew.reach('L', hx, hy, -1.0, [-1, -0.4, 0]);
    crew.set('head', 0, 0.75 * ease(t, FILM.horse + 3.4, FILM.horse + 3.8), 0); // he looks round at us
  };

  const filmSaloon = (t) => {
    // The milk slides in; he looks at it; the hat comes off; in it goes; back on.
    const slide = ease(t, FILM.milk + 0.1, FILM.milk + 0.95);
    const grab = ease(t, FILM.milkFor - 0.1, FILM.milkFor + 0.5);
    const off = ease(t, FILM.milkFor + 0.3, FILM.milkFor + 1.0);
    const lift = ease(t, FILM.milkFor + 0.9, FILM.milkFor + 1.5);
    const tip = ease(t, FILM.milkFor + 1.4, FILM.milkFor + 1.9);
    const done = ease(t, FILM.milkFor + 3.0, FILM.milkFor + 3.35);
    const on = ease(t, FILM.milkFor + 3.35, FILM.milkFor + 3.95);
    hero.stand(0, 0, -0.12, 0);
    hero.set('spine', 0.04);
    hero.set('head', 0.34 * ease(t, FILM.milk + 0.5, FILM.milk + 1) * (1 - on), 0.12 * (1 - slide), 0);
    // The glass (his right hand: screen left).
    const gx = lerp(lerp(-2.6, -0.2, slide), lerp(-0.2, -0.1, lift), grab);
    const gy = 0.96 + 0.34 * lift * (1 - done);
    const gz = 0.42;
    glass.position.set(gx, gy, gz);
    glass.rotation.z = -1.75 * tip * (1 - done);
    if (grab > 0) hero.reach('R', lerp(-0.3, gx - 0.03, grab), lerp(0.9, gy + 0.14, grab), lerp(0.1, gz - 0.03, grab), [-1, -0.5, 0]);
    // The hat: off his head, upside down on the bar, and back.
    wear(heroHat, hero, 'head', ...HEAD_HAT, [-0.14, 0, 0]);
    const h = off * (1 - on);
    if (h > 0) {
      const x = lerp(heroHat.position.x, SETS.saloon + 0.13, h);
      const y = lerp(heroHat.position.y, 1.13, h) + Math.sin(h * Math.PI) * 0.12;
      const z = lerp(heroHat.position.z, 0.4, h);
      heroHat.position.set(x, y, z);
      heroHat.rotation.set(-0.14 + (Math.PI + 0.3) * h, 0, 0);
      hero.reach('L', x - SETS.saloon + 0.2, y, z - 0.05, [1, -0.6, 0]);
    } else if (t > FILM.milkFor + 0.1 && t < FILM.milkFor + 0.35) hero.reach('L', 0.2, 1.3, 0.05, [1, -0.6, 0]);
    pour.visible = tip > 0.6 && done < 0.1;
    pour.position.set(gx + 0.15, gy + 0.05, gz);
    pour.scale.y = 0.25;
    // It runs down his face. He doesn't mind.
    const run = ease(t, FILM.milkFor + 4.0, FILM.milkFor + 4.8);
    drips.visible = run > 0;
    if (run > 0) {
      hero.mesh.updateWorldMatrix(true, true);
      drips.position.copy(C.worldToLocal(p0.set(0, 0.2, 0.135).applyMatrix4(hero.bones.head.matrixWorld)));
      drips.scale.y = run;
    }
  };

  const HX = -1.75;
  const RX = 1.75;
  const filmStreet = (t) => {
    const F = FILM;
    // The hero: hands by his holsters, then the draw, and what he makes of it.
    const draw = ease(t, F.drew + 0.05, F.drew + 0.28);
    const won = ease(t, F.ours + 0.2, F.ours + 0.9);
    const point = ease(t, F.falls + 3.4, F.falls + 3.9) * (1 - ease(t, F.fallsAgain + 0.6, F.fallsAgain + 1.2)); // "down"
    hero.stand(HX, 0, 0, Math.PI / 2 - 0.9 * won);
    hero.set('hipL', 0, 0, 0.16);
    hero.set('hipR', 0, 0, -0.16);
    hero.set('spine', 0.05);
    const toUs = ease(t, F.remember - 0.5, F.remember) * (1 - ease(t, F.falls - 0.8, F.falls));
    hero.set('head', 0.05, -1.25 * toUs, 0);
    const twitch = Math.sin(t * 9) * 0.012;
    // His right hand's on the far side of the picture's camera: he faces +x, so it's toward us (+z).
    hero.reach('R', lerp(lerp(HX + 0.02, HX + 0.52, draw), HX + 0.1, won), lerp(lerp(0.68 + twitch, lerp(1.05, 0.72 + Math.sin(t * 8) * 0.06, point), draw), 1.62, won), lerp(0.24, 0.12, draw), [-0.4, -1, 0.4]);
    hero.reach('L', lerp(HX + 0.02, HX + 0.25, won), lerp(0.68 - twitch, 1.6, won), lerp(-0.24, -0.1, won), [-0.4, -1, -0.4]);
    wear(heroHat, hero, 'head', ...HEAD_HAT, [-0.14, 0, 0]);
    guns[0].visible = draw > 0;
    if (draw > 0) hold(guns[0], hero, 'R', Math.PI / 2 - 0.9 * won, lerp(-0.5 * point, 1.3, won));
    // Its flag: BANG.
    const out = ease(t, F.faster, F.faster + 0.18) * (1 - ease(t, F.ours - 0.2, F.ours));
    flag.visible = flagStick.visible = out > 0.02;
    if (out > 0.02) {
      const gx = guns[0].position.x - SETS.street;
      const gy = guns[0].position.y + 0.03;
      const gz = guns[0].position.z;
      const len = 0.42 * out;
      const a = -0.5 * point;
      flagStick.position.set(gx + (0.29 + len / 2) * Math.cos(a), gy + (0.29 + len / 2) * Math.sin(a), gz);
      flagStick.scale.x = len;
      flagStick.rotation.z = a;
      flag.position.set(gx + (0.29 + len) * Math.cos(a), gy + (0.29 + len) * Math.sin(a) - 0.12 * out, gz + 0.01);
      flag.scale.set(out, 0.2 + 0.8 * out, 1);
      flag.rotation.z = Math.sin(t * 6) * 0.05;
    }

    // The Ranger: his star's too heavy. He's slow. He forgets his part. He lies down with care.
    const heft = ease(t, F.star - 0.2, F.star + 0.6);
    const kneel = ease(t, F.fallsAgain + 1.5, F.fallsAgain + 2.4);
    const lie = ease(t, F.fallsAgain + 2.5, F.fallsAgain + 3.8);
    const fold = ease(t, F.fallsAgain + 3.8, F.fallsAgain + 4.4);
    const fumble = ease(t, F.faster + 0.2, F.faster + 0.7) * (1 - ease(t, F.falls - 0.6, F.falls));
    ranger.stand(RX, 0, 0, -Math.PI / 2);
    const stoop = 0.12 + 0.24 * heft * (1 - ease(t, F.county, F.county + 1)) + 0.03 * Math.sin(t * 2);
    // Down on his knees, then onto his back, feet to the hero.
    ranger.root.position.y = ranger.rest.y - 0.3 * kneel * (1 - lie) + 0.1 * lie;
    ranger.set('root', -1.5 * lie);
    ranger.set('hipL', -0.9 * kneel * (1 - lie), 0, 0.12 * (1 - lie));
    ranger.set('hipR', -0.9 * kneel * (1 - lie), 0, -0.12 * (1 - lie));
    ranger.set('kneeL', 1.75 * kneel * (1 - lie));
    ranger.set('kneeR', 1.75 * kneel * (1 - lie));
    ranger.set('spine', stoop * (1 - kneel));
    // Glances: off to someone past the camera (what do I do?), at the hero, at the ground.
    const aside = ease(t, F.falls + 1.5, F.falls + 1.9) * (1 - ease(t, F.falls + 3.9, F.falls + 4.3));
    const floor = ease(t, F.fallsAgain + 0.7, F.fallsAgain + 1.1) * (1 - lie);
    ranger.set('head', -0.1 * (1 - kneel) + 0.5 * floor + 0.4 * fumble, 1.25 * aside, 0.12 * heft * (1 - lie));
    const hands = 0.7;
    // His left hand's toward us (he faces -x). It holds the star up; then his gun hand hunts for the holster.
    ranger.reach('L', lerp(RX - 0.02, RX - 0.24, heft * (1 - kneel)), lerp(hands, 1.0, heft * (1 - kneel)), lerp(0.24, 0.1, heft * (1 - kneel)), [0.4, -1, 0.5]);
    ranger.reach('R', RX - 0.02 + Math.sin(t * 13) * 0.05 * fumble, hands + Math.sin(t * 17) * 0.05 * fumble, -0.22, [0.4, -1, -0.5]);
    if (fold > 0) {
      // Hands folded on his chest, like the pictures of it he's seen.
      ranger.reach('L', RX + 0.93, lerp(0.2, 0.33, fold), lerp(0.25, 0.03, fold), [-0.3, 0.6, 1]);
      ranger.reach('R', RX + 0.9, lerp(0.2, 0.35, fold), lerp(-0.25, -0.03, fold), [-0.3, 0.6, -1]);
    }
    wear(rangerHat, ranger, 'head', ...HEAD_HAT, [-0.05, 0, 0]);
    wear(star, ranger, 'chest', 0, -0.09, 0.105, [0.02, 0, 0.12 * Math.sin(t * 1.7) * (1 - kneel)]);

    // A tumbleweed, of a kind.
    const blow = clamp01((t - F.county - 0.6) / 4.2);
    weed.visible = weedString.visible = blow > 0 && blow < 1;
    const wx = lerp(-5.5, 5.5, blow);
    weed.position.set(wx, 0.24 + Math.abs(Math.sin(blow * 22)) * 0.2, 0.55);
    weed.rotation.z = -blow * 30;
    weedString.position.copy(weed.position);
    // They measured: one of the crew, with the tape between them.
    const m = ease(t, F.miles, F.measured + 0.4);
    crew.mesh.visible = tape.visible = t >= F.miles && t < F.drew - 0.6;
    if (crew.mesh.visible) {
      const cx = lerp(HX + 0.45, RX - 0.62, m);
      const s = Math.sin(cx * 7);
      crew.stand(cx, 0, 0.35, Math.PI / 2 - 1.1 * ease(t, F.measured + 0.5, F.measured + 0.9));
      crew.set('spine', 0.35);
      crew.set('hipL', -0.3 - s * 0.4 * (1 - m));
      crew.set('hipR', -0.3 + s * 0.4 * (1 - m));
      crew.set('kneeL', 0.4);
      crew.set('kneeR', 0.4);
      crew.set('head', -0.2, -0.2, 0);
      crew.reach('R', cx + 0.22, 0.62, 0.5, [-0.5, -1, 0.5]);
      crew.reach('L', cx + 0.22, 0.62, 0.3, [-0.5, -1, -0.5]);
      tape.position.set(HX + 0.1, 0.6, 0.42);
      tape.scale.x = Math.max(0.01, cx + 0.2 - HX - 0.1);
    }
    // The bank goes over. Nobody's behind it.
    const over = clamp01((t - F.ours - 1.2) / 0.9) ** 2;
    jail.pivot.rotation.x = -1.5 * over;
  };

  const film = (t) => {
    const now = setAt(t);
    for (const [name, g] of Object.entries(sets)) g.visible = name === now;
    cast.position.x = 0;
    for (const o of [hero.mesh, ranger.mesh, crew.mesh, heroHat, rangerHat, star, ...guns]) o.visible = false;
    // The cast is the group's, so a set's figures stand at its x.
    const at = SETS[now];
    offset = at;
    ({ desert: filmDesert, ride: filmRide, saloon: filmSaloon, street: filmStreet })[now](t);
  };
  // The players work in their set's own space: stand and reach add its x.
  let offset = 0;
  for (const p of [hero, ranger, crew]) {
    const stand = p.stand.bind(p);
    const reach = p.reach.bind(p);
    p.stand = (x, y, z, f) => stand(x + offset, y, z, f);
    p.reach = (s, x, y, z, pole) => reach(s, x + offset, y, z, pole);
  }

  group.userData.film = film;
  group.userData.dispose = () => {
    donkey.dispose();
    for (const p of [hero, ranger, crew]) p.mesh.skeleton.dispose();
    trash.forEach((x) => x.dispose());
  };
  // The signs' lettering, once it's in.
  document.fonts?.load?.('40px Rye').then(() => repaint.forEach((draw) => draw())).catch(() => {});
  film(0);
  return group;
}
