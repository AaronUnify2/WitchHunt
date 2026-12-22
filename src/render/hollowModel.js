// The Hollow (Dec 22; ai/SiegeDead.js): twice a man's height, stooped, long
// in the arm, and nothing in it: its front's torn open from the collar bones
// to the belly, the ribs broken outward, and you can see its spine against the
// inside of its back. A small head hung forward with no eyes in it; hands as
// big as a man's chest.
//
// The figure kit's spec and its poses (render/PosedFigure.js). Model space:
// faces +z, feet at y = 0, right side on -x; the kit's 1.7 m, stretched to
// its height (config.siegeDead.hollow.look).

import * as THREE from 'three';
import { arm, legsWalk } from './PosedFigure.js';
import { noise3 } from './propKit.js';

const SIDES = [
  ['R', -1],
  ['L', 1],
];

function joints() {
  const j = [
    ['root', null, 0, 0, 0],
    ['hips', 'root', 0, 0.87, 0],
    ['spine', 'hips', 0, 1.0, -0.02],
    ['chest', 'spine', 0, 1.2, -0.02],
    ['neck', 'chest', 0, 1.43, 0.06],
    ['head', 'neck', 0, 1.47, 0.15],
  ];
  for (const [n, s] of SIDES) {
    j.push([`shoulder${n}`, 'chest', s * 0.265, 1.4, 0]);
    j.push([`elbow${n}`, `shoulder${n}`, s * 0.33, 1.02, -0.02]);
    j.push([`wrist${n}`, `elbow${n}`, s * 0.345, 0.64, 0.03]);
    j.push([`hip${n}`, 'hips', s * 0.11, 0.85, 0]);
    j.push([`knee${n}`, `hip${n}`, s * 0.13, 0.46, 0.03]);
    j.push([`ankle${n}`, `knee${n}`, s * 0.135, 0.07, -0.02]);
  }
  return j;
}

// Its hide, from the back round to the torn edges in front: half width and half depth at height y, and how far round
// (radians from straight behind) it's still there.
const HIDE = [
  // y, rx, rz, round
  [0.84, 0.165, 0.13, 3.14],
  [0.93, 0.158, 0.125, 2.95],
  [1.0, 0.158, 0.125, 2.35],
  [1.12, 0.195, 0.145, 2.0],
  [1.26, 0.232, 0.162, 1.85],
  [1.36, 0.245, 0.155, 1.95],
  [1.43, 0.225, 0.12, 2.3],
  [1.48, 0.13, 0.085, 3.14],
];

function hideAt(y) {
  let i = 1;
  while (i < HIDE.length - 1 && HIDE[i][0] < y) i++;
  const a = HIDE[i - 1];
  const b = HIDE[i];
  let k = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  k = k * k * (3 - 2 * k);
  return { rx: a[1] + (b[1] - a[1]) * k, rz: a[2] + (b[2] - a[2]) * k, round: a[3] + (b[3] - a[3]) * k };
}

// A point on it: `a` radians round from straight behind (+ toward its left), `swell` times out.
function onHide(y, a, swell, out) {
  const h = hideAt(y);
  return out.set(Math.sin(a) * h.rx * swell, y, -Math.cos(a) * h.rz * swell - 0.015);
}

// The hide as a sheet (inside: its inner face, a little in and turned round).
function hide(inside) {
  const across = 40;
  const up = 26;
  const pos = [];
  const uv = [];
  const index = [];
  const p = new THREE.Vector3();
  for (let j = 0; j <= up; j++) {
    const y = 0.84 + (0.64 * j) / up;
    for (let i = 0; i <= across; i++) {
      const u = (i / across) * 2 - 1;
      const { round } = hideAt(y);
      const ragged = round >= 3.1 ? 0 : (noise3(u > 0 ? 3 : 9, y * 22, 1) - 0.5) * 0.55 + (noise3(u > 0 ? 5 : 1, y * 60, 2) - 0.5) * 0.2;
      const a = u * Math.min(Math.PI, round + ragged);
      onHide(y, a, inside ? 0.93 : 1 + (Math.abs(u) > 0.9 && round < 3.1 ? 0.05 : 0), p); // (its lips curl out)
      pos.push(p.x, p.y, p.z);
      uv.push(i / across, j / up);
    }
  }
  const w = across + 1;
  for (let j = 0; j < up; j++) {
    for (let i = 0; i < across; i++) {
      const a = j * w + i;
      const b = a + 1;
      const c = a + w;
      const d = c + 1;
      if (inside) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  return sheet(pos, uv, index);
}

function sheet(pos, uv, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// A rib: out from the spine round the inside of its side, then sprung open past the torn edge.
function rib(side, i) {
  const y = 1.06 + i * 0.062;
  const long = [1.75, 2.1, 1.95, 2.25, 1.85, 2.05][side > 0 ? i : 5 - i]; // broken off short: there's nothing across the front

  const pts = [];
  const p = new THREE.Vector3();
  for (let k = 0; k <= 8; k++) {
    const q = k / 8;
    const a = 0.12 + (long - 0.12) * q;
    const open = Math.max(0, a - 1.5); // past its side: out and away
    onHide(y - q * 0.07, side * a, 0.95 + open * 0.3, p);
    p.x += side * open * 0.1;
    p.z += open * 0.11;
    pts.push(p.clone());
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return { geometry: new THREE.TubeGeometry(curve, 18, 0.0145, 6), tip: pts[8], before: pts[7] };
}

// What's left of its trousers, hung off its hips (front and back faces both drawn).
function rags(inside) {
  const around = 30;
  const pos = [];
  const uv = [];
  const index = [];
  for (let j = 0; j <= 5; j++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const hem = 0.6 + noise3(Math.cos(a) * 3, Math.sin(a) * 3, 4) * 0.2;
      const q = j / 5;
      const y = 0.95 + (hem - 0.95) * q;
      const r = (0.178 + q * 0.05) * (inside ? 0.95 : 1) * (1 + 0.05 * Math.sin(a * 9));
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r * 0.84);
      uv.push(i / around, q);
    }
  }
  const w = around + 1;
  for (let j = 0; j < 5; j++) {
    for (let i = 0; i < around; i++) {
      const a = j * w + i;
      if (inside) index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      else index.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  return sheet(pos, uv, index);
}

// k: config.siegeDead.hollow.look.
export function hollowSpec(k) {
  const masses = [
    ['hips', null, 0, 0.88, -0.005, 0.15, 0.085, 0.115, 'skinDark'],
    // The hump of its shoulders, over the hole.
    ['chest', 'neck', 0, 1.44, -0.055, 0.21, 0.07, 0.09, 'skin'],
    ['neck', 'chest', 0, 1.45, 0.02, 0.075, 0.06, 0.09, 'skin'],
    // The head: long, small for it, the brow heavy, the sockets empty.
    ['head', null, 0, 1.525, 0.175, 0.07, 0.085, 0.088, 'skin'],
    ['head', null, 0, 1.555, 0.215, 0.064, 0.03, 0.05, 'skin'],
    ['head', null, -0.03, 1.525, 0.245, 0.02, 0.019, 0.02, 'inside'],
    ['head', null, 0.03, 1.525, 0.245, 0.02, 0.019, 0.02, 'inside'],
    ['head', null, 0, 1.49, 0.258, 0.01, 0.017, 0.012, 'inside'],
    // The jaw, hung off it, and the black between.
    ['head', null, 0, 1.445, 0.215, 0.042, 0.038, 0.044, 'inside'],
    ['head', null, 0, 1.405, 0.2, 0.05, 0.022, 0.055, 'skinDark'],
  ];
  const limbs = [];
  const tubes = [
    // The collar bones, bare.
    ['chest', -0.24, 1.42, 0.03, -0.03, 1.4, 0.115, 0.016, 0.014, 'bone'],
    ['chest', 0.24, 1.42, 0.03, 0.03, 1.4, 0.115, 0.016, 0.014, 'bone'],
    // Shreds hung in the hole.
    ['chest', -0.09, 1.38, 0.05, -0.075, 1.17, 0.075, 0.012, 0.004, 'raw'],
    ['chest', 0.035, 1.38, 0.07, 0.05, 1.25, 0.085, 0.01, 0.003, 'raw'],
    ['chest', 0.12, 1.37, 0.04, 0.125, 1.11, 0.06, 0.013, 0.004, 'raw'],
    ['chest', -0.015, 1.37, 0.06, -0.02, 1.29, 0.07, 0.009, 0.003, 'raw'],
  ];
  const sheets = [
    { bone: 'spine', other: 'chest', geometry: hide(false), key: 'skin', from: [0, 0.96, 0], to: [0, 1.2, 0] },
    { bone: 'spine', other: 'chest', geometry: hide(true), key: 'cave', from: [0, 0.96, 0], to: [0, 1.2, 0] },
    { bone: 'hips', geometry: rags(false), key: 'rag', from: [0, 0.9, 0], to: [0, 0.6, 0] },
    { bone: 'hips', geometry: rags(true), key: 'rag', from: [0, 0.9, 0], to: [0, 0.6, 0] },
  ];
  // The spine, knuckle by knuckle, standing out inside its back.
  for (let i = 0; i < 9; i++) {
    const y = 0.95 + i * 0.053;
    masses.push([i < 4 ? 'spine' : 'chest', null, 0, y, -hideAt(y).rz * 0.86, 0.021, 0.021, 0.024, 'bone', undefined, true]);
  }
  for (const [n, s] of SIDES) {
    for (let i = 0; i < 6; i++) {
      const r = rib(s, i);
      sheets.push({ bone: i < 1 ? 'spine' : 'chest', other: i < 1 ? 'chest' : undefined, geometry: r.geometry, key: 'bone', from: [0, 0.96, 0], to: [0, 1.2, 0] });
      // Its broken end, sharp.
      const d = r.tip.clone().sub(r.before).setLength(0.035);
      tubes.push(['chest', r.tip.x, r.tip.y, r.tip.z, r.tip.x + d.x, r.tip.y + d.y, r.tip.z + d.z, 0.0145, 0.002, 'bone']);
    }
    masses.push([`shoulder${n}`, 'chest', s * 0.262, 1.405, 0, 0.08, 0.075, 0.08, 'skin']);
    limbs.push([`shoulder${n}`, `elbow${n}`, 0.056, 0.036, 'skin', 0.12]);
    limbs.push([`elbow${n}`, `wrist${n}`, 0.04, 0.036, 'skin', 0.42]);
    limbs.push([`hip${n}`, `knee${n}`, 0.088, 0.052, 'skin', 0.08]);
    limbs.push([`knee${n}`, `ankle${n}`, 0.052, 0.036, 'skin', 0.3]);
    masses.push([`ankle${n}`, null, s * 0.137, 0.035, 0.045, 0.055, 0.036, 0.115, 'skin']);
    // Its hands: a slab of a palm, long hooked fingers and black nails.
    masses.push([`wrist${n}`, null, s * 0.348, 0.565, 0.035, 0.032, 0.07, 0.058, 'skin']);
    for (let f = 0; f < 4; f++) {
      const z = -0.012 + f * 0.034;
      const long = [0.1, 0.125, 0.13, 0.11][f];
      const x = s * 0.35;
      tubes.push([`wrist${n}`, x, 0.52, z, x + s * 0.006, 0.52 - long * 0.62, z + 0.008, 0.0165, 0.0145, 'skin']);
      tubes.push([`wrist${n}`, x + s * 0.006, 0.52 - long * 0.6, z + 0.008, x - s * 0.028, 0.52 - long * 1.25, z + 0.016, 0.0145, 0.011, 'skin']);
      tubes.push([`wrist${n}`, x - s * 0.027, 0.52 - long * 1.22, z + 0.016, x - s * 0.052, 0.52 - long * 1.5, z + 0.022, 0.0115, 0.002, 'nail']);
    }
    tubes.push([`wrist${n}`, s * 0.335, 0.59, 0.085, s * 0.31, 0.51, 0.125, 0.018, 0.013, 'skin']);
    tubes.push([`wrist${n}`, s * 0.31, 0.512, 0.125, s * 0.295, 0.47, 0.13, 0.013, 0.002, 'nail']);
  }
  const all = { ...k.colours, cave: k.colours.raw };
  return {
    height: k.height,
    joints: joints(),
    colours: all,
    masses,
    limbs,
    tubes,
    sheets,
    paint,
    glow: Object.fromEntries(Object.keys(all).map((key) => [key, 1])), // (all of it: the floodlights: HollowRenderer)
  };
}

// Mottled hide, tight over the bones; raw round the hole, black deep inside it.
function paint(key, p, out, c) {
  const n = noise3(p.x * 14, p.y * 14, p.z * 14);
  if (key === 'skin' || key === 'skinDark') {
    out.lerp(c.skinDark, Math.min(1, Math.max(0, n - 0.3) * 1.5 + Math.max(0, noise3(p.x * 4, p.y * 3, p.z * 4) - 0.45) * 1.4));
    // Dirt to its knees and elbows, dried blood run down from the hole, its fingers black.
    if (p.y < 0.5) out.lerp(c.rag, (0.5 - p.y) * 1.3 * (0.5 + n));
    if (Math.abs(p.x) > 0.29 && p.y < 0.66) out.lerp(c.nail, Math.min(0.85, (0.66 - p.y) * 5));
    if (p.y < 0.97 && p.z > -0.03 && Math.abs(p.x) < 0.24) out.lerp(c.raw, Math.max(0, noise3(p.x * 34, p.y * 4, 7) - 0.4) * 2.2 * Math.max(0, (p.y - 0.25) / 0.72));
    const veins = Math.abs(noise3(p.x * 9 + 4, p.y * 6, p.z * 9) - 0.5);
    if (veins < 0.035) out.lerp(c.raw, 0.5);
    if (p.y > 0.97 && p.y < 1.45 && Math.abs(p.x) < 0.26) {
      // How near the torn edge it is.
      const h = hideAt(p.y);
      const a = Math.abs(Math.atan2(p.x / h.rx, -(p.z + 0.015) / h.rz));
      if (h.round < 3.1) out.lerp(c.raw, Math.max(0, Math.min(0.95, 1 - (h.round - a) * 2.6 + (n - 0.5) * 0.6)));
    }
  } else if (key === 'cave') {
    out.lerp(c.inside, 0.5 + 0.45 * Math.min(1, n * 1.5));
  } else if (key === 'bone') {
    out.lerp(c.raw, Math.max(0, n - 0.42) * 1.6);
  } else if (key === 'rag') {
    out.multiplyScalar(0.7 + n * 0.7);
  }
}

// ---- how it moves ------------------------------------------------------------------------------------------------

const ease = (k) => k * k * (3 - 2 * k);
const clamp = (k) => Math.max(0, Math.min(1, k));

// m: HollowRenderer's: { state, timer, struck, windup, recover, tear (0..1 through its wind-up at the wire, or -1),
// stride (0..: strides walked), pace (0..1: how much it's walking), fall (0..1 through its death) }.
export function hollowPose(h, m, t) {
  const slow = Math.sin(t * 1.1);
  // Stooped, its head up to look where it's going, its arms hanging.
  h.set('spine', 0.16 + slow * 0.015);
  h.set('chest', 0.24 + slow * 0.03);
  h.set('neck', 0.22);
  h.set('head', -0.42 + slow * 0.02, Math.sin(t * 0.7) * 0.12, Math.sin(t * 0.43) * 0.08);
  arm(h, 'R', 0.3 + slow * 0.03, 0.1, 0.35);
  arm(h, 'L', 0.34 - slow * 0.03, 0.12, 0.3);
  h.set('kneeR', 0.14);
  h.set('kneeL', 0.14);
  h.set('hipR', -0.1);
  h.set('hipL', -0.1);

  if (m.state === 'dying' || m.state === 'corpse') return fall(h, m);

  if (m.pace > 0.02) {
    const s = m.stride * Math.PI;
    const w = Math.sin(s);
    legsWalk(h, s, 0.36 * m.pace, 0.62 * m.pace);
    h.add('hips', 0, w * 0.1 * m.pace, -Math.cos(s) * 0.05 * m.pace);
    h.add('chest', 0.05 * Math.abs(w) * m.pace, -w * 0.16 * m.pace, Math.cos(s) * 0.05 * m.pace);
    arm(h, 'R', 0.26 + w * 0.34 * m.pace, 0.1, 0.3);
    arm(h, 'L', 0.28 - w * 0.34 * m.pace, 0.12, 0.28);
    h.add('head', 0.04 * Math.abs(w) * m.pace, 0, 0);
  }

  if (m.tear >= 0) tear(h, m.tear, t);
  else if (m.state === 'attack') swing(h, m);
  else if (m.state === 'stagger') {
    // Thrown back off its feet's balance, its arms out.
    const k = clamp(m.timer / 0.5);
    h.tip(-0.2 * k);
    h.set('spine', -0.22 * k);
    h.set('chest', -0.34 * k, 0.24 * k, 0);
    h.set('neck', -0.2 * k);
    h.set('head', -0.5 * k, -0.3 * k, 0.3 * k);
    arm(h, 'R', 0.9 * k, 0.95 * k, 0.7);
    arm(h, 'L', 0.5 * k, 1.15 * k, 0.5);
    h.set('hipR', -0.55 * k);
    h.set('kneeR', 0.7 * k);
    h.set('hipL', 0.3 * k);
    h.set('kneeL', 0.25);
  }
}

// At the wire (k: 0..1): both hands up into it, its weight back on it, shuddering harder and harder; then up and over.
function tear(h, k, t) {
  const reach = ease(clamp(k / 0.22));
  const pull = ease(clamp((k - 0.22) / 0.55));
  const heave = ease(clamp((k - 0.84) / 0.16));
  const shudder = Math.sin(t * 41) * 0.05 * pull * (1 - heave);
  const up = 0.75 * reach + 0.5 * pull + 1.35 * heave;
  arm(h, 'R', up + shudder, 0.2, 0.15 + pull * 0.2);
  arm(h, 'L', up - shudder, 0.2, 0.15 + pull * 0.2);
  h.set('spine', 0.22 * reach - 0.42 * pull - 0.16 * heave, shudder);
  h.set('chest', 0.3 * reach - 0.5 * pull - 0.2 * heave, shudder * 1.4);
  h.set('neck', 0.1 - 0.2 * heave);
  h.set('head', -0.35 - 0.3 * pull, 0, shudder * 3);
  h.set('hipR', -0.2 - 0.42 * pull);
  h.set('kneeR', 0.25 + 0.6 * pull - 0.4 * heave);
  h.set('hipL', 0.12 * reach - 0.36 * pull);
  h.set('kneeL', 0.25 + 0.55 * pull - 0.4 * heave);
  h.rise(-0.07 * pull * (1 - heave) * h.k);
  h.tip(-0.13 * pull + 0.05 * heave);
}

// The swing: the whole of it wound round to its right with that arm out and up behind, then across.
function swing(h, m) {
  if (!m.struck) {
    const k = ease(clamp(m.timer / (m.windup * 0.8)));
    h.set('spine', 0.1, -0.42 * k, 0);
    h.set('chest', 0.12 - 0.1 * k, -0.62 * k, 0.12 * k);
    h.set('head', -0.35, 0.75 * k, 0);
    arm(h, 'R', 0.5 - 0.3 * k, 0.1 + 1.75 * k, 0.35 + 0.35 * k);
    arm(h, 'L', 0.4 + 0.7 * k, 0.2, 0.6);
    h.set('hipR', 0.24 * k);
    h.set('kneeR', 0.3 * k);
    h.set('hipL', -0.45 * k);
    h.set('kneeL', 0.45 * k);
    return;
  }
  const q = clamp((m.timer - m.windup) / 0.22);
  const back = ease(clamp((m.timer - m.windup - 0.35) / (m.recover - 0.35)));
  const k = ease(q) * (1 - back);
  h.set('spine', 0.3 * k + 0.1, 0.5 * k, 0);
  h.set('chest', 0.4 * k + 0.1, 0.7 * k, 0);
  h.set('head', -0.5, -0.5 * k, 0);
  arm(h, 'R', 1.25 * k + 0.3 * (1 - k), 0.5 * (1 - q) + 0.05, 0.12, 0.5 * k);
  arm(h, 'L', 0.1, 0.5 * k + 0.1, 0.4);
  h.set('hipL', -0.6 * k);
  h.set('kneeL', 0.6 * k);
  h.set('hipR', 0.35 * k);
  h.set('kneeR', 0.2);
}

// Its knees go, it hangs there, and it comes down on its face.
function fall(h, m) {
  const k = m.state === 'corpse' ? 1 : m.fall;
  const knees = ease(clamp(k / 0.34));
  const over = clamp((k - 0.4) / 0.4);
  const o = over * over; // (faster and faster)
  const flat = ease(clamp((k - 0.8) / 0.2));
  h.set('hipR', -0.75 * knees * (1 - o));
  h.set('hipL', -0.6 * knees * (1 - o));
  h.set('kneeR', 1.75 * knees * (1 - o * 0.85));
  h.set('kneeL', 1.6 * knees * (1 - o * 0.92));
  h.set('ankleR', 0.5 * knees);
  h.set('ankleL', 0.5 * knees);
  h.set('spine', 0.16 + 0.25 * knees - 0.4 * o);
  h.set('chest', 0.24 + 0.3 * knees - 0.6 * o + 0.06 * flat);
  h.set('neck', 0.3 * knees - 0.2 * o);
  h.set('head', 0.5 * knees - 0.6 * o, 0.8 * flat, 0);
  arm(h, 'R', 0.2 + 2.2 * o, 0.15 + 0.35 * o, 0.3 + 0.4 * o);
  arm(h, 'L', 0.25 + 1.2 * o, 0.15 + 0.7 * o, 0.3 + 0.7 * o);
  h.rise(-0.43 * knees * (1 - o * 0.6) * h.k);
  h.tip(0.12 * knees + 1.42 * o);
}
