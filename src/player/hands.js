// Tom's hands and forearms (Dec 22; docs/PART_ONE_AUDIT.md G2, and Aaron's
// concept art, docs/concept-art/zombie-1.jpg: a hand under the fore-end, the
// forearm running off the bottom of the screen).
//
// One hand, reused by every weapon. A hold (config.viewModel.hands.holds)
// says where the palm sits, which way it faces, which way the fingers point,
// and a few plain shapes for what's in it; each finger is then curled joint by
// joint until it touches. The surface is a smooth field round the bones (a
// palm, knuckles, three-jointed fingers, the ball of the thumb), swept as
// tubes, so fingers run into the palm without seams and creases stay sharp.
//
// Colours are baked like the guns' (unlit: OPEN_QUESTIONS #32): light from
// above, dark in the creases and where the hand meets the gun. So hands and
// sleeves share the steel's material and are tinted with it.
//
// Hand space, as a right hand: the wrist at the origin, fingers along -z, the
// palm facing -y, the thumb on the -x side. A left hand is its mirror image.
// Everything returned is turned into the weapon's axes, the wrist at 0.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Knuckle x, y, z; the three bones' lengths; the finger's radius at the
// knuckle; how far it splays. Metres, an adult's: index, middle, ring, little.
const FINGERS = [
  { at: [-0.029, 0.003, -0.088], bones: [0.043, 0.026, 0.0195], r: 0.0116, splay: -0.045 },
  { at: [-0.0095, 0.006, -0.093], bones: [0.047, 0.03, 0.0205], r: 0.0118, splay: -0.01 },
  { at: [0.0098, 0.004, -0.088], bones: [0.044, 0.028, 0.0205], r: 0.0114, splay: 0.02 },
  { at: [0.0275, -0.001, -0.079], bones: [0.035, 0.021, 0.0185], r: 0.0102, splay: 0.06 },
];
// Dec 22 (Aaron: "a little out of proportion here and there"): the thumb was a fifth too long and as thin at its pad as a
// finger; the fingers splayed apart and tapered away from each other; the wrist ran on past the joint, so a bent one had a stump.
const THUMB = { at: [-0.021, -0.012, -0.016], bones: [0.043, 0.03, 0.02], radii: [0.0135, 0.0126, 0.0121, 0.0104] };
const THUMB_LIMIT = 1.15; // radians a thumb's joint will close past the way it's posed
const CURL_LIMIT = [1.5, 1.8, 1.15];
const PALM_AT = [0, -0.0155, -0.064]; // the middle of the palm's skin: a hold's `at` goes here

const REACH = [0.003, 0.007, 0.014, 0.025]; // how far out the shading looks for something close by

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

// Distance from (x, y, z) to a tapered capsule c: [ax, ay, az, bx, by, bz, ra, rb (as ra)].
function capsule(c, x, y, z) {
  const bx = c[3] - c[0];
  const by = c[4] - c[1];
  const bz = c[5] - c[2];
  const px = x - c[0];
  const py = y - c[1];
  const pz = z - c[2];
  const l2 = bx * bx + by * by + bz * bz || 1e-9;
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l2));
  const dx = px - bx * t;
  const dy = py - by * t;
  const dz = pz - bz * t;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (c[6] + ((c[7] ?? c[6]) - c[6]) * t);
}

// The smaller of two distances, rounded over where they're within k.
function smin(a, b, k) {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

// How far a point (weapon space) is from what the hand holds: boxes
// { box: [cx, cy, cz, half x, half y, half z] } and rods { rod: [a..., b..., r] }.
export function heldDistance(held, x, y, z) {
  let d = Infinity;
  for (const s of held) {
    if (s.rod) {
      d = Math.min(d, capsule(s.rod, x, y, z));
      continue;
    }
    const b = s.box;
    const qx = Math.abs(x - b[0]) - b[3];
    const qy = Math.abs(y - b[1]) - b[4];
    const qz = Math.abs(z - b[2]) - b[5];
    const ox = Math.max(qx, 0);
    const oy = Math.max(qy, 0);
    const oz = Math.max(qz, 0);
    d = Math.min(d, Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0));
  }
  return d;
}

const WRIST_END = 0.006; // how far the hand runs on past the wrist joint, into the sleeve's bare wrist

// The palm's bones, in hand space: the wrist (two side by side: it's an
// oval), a bone to each knuckle, the heel and the ball of the thumb.
function palmBones(thumb) {
  const list = [
    [-0.005, 0, WRIST_END, -0.012, 0, -0.014, 0.0125, 0.018],
    [0.005, 0, WRIST_END, 0.011, -0.001, -0.014, 0.0125, 0.017],
    [0.017, -0.006, -0.012, 0.026, -0.006, -0.058, 0.0155, 0.0125], // the heel, down the little finger's side
    [-0.013, -0.006, -0.012, -0.022, -0.007, -0.052, 0.0145, 0.0115],
  ];
  FINGERS.forEach((f, i) => {
    list.push([(i - 1.5) * 0.0095, 0.002, -0.012, f.at[0], f.at[1] - 0.002, f.at[2] + 0.004, 0.0135, f.r * 1.1]);
    list.push([(i - 1.5) * 0.007, 0.0125, -0.02, f.at[0], f.at[1] + 0.0055, f.at[2] + 0.002, 0.003, 0.0085]); // the cord over the back of the hand, up to the knuckle
  });
  // The ball of the thumb, and the web of skin across to the first finger.
  list.push([-0.013, -0.009, -0.01, thumb[1].x, thumb[1].y, thumb[1].z, 0.0165, 0.0122]);
  const web = thumb[0].clone().lerp(thumb[1], 0.55);
  list.push([web.x, web.y, web.z, -0.024, -0.001, -0.062, 0.0105, 0.0085]);
  return list;
}

// (Well clear of the palm, a ball round it will do: this runs a lot.)
function palmDistance(palm, x, y, z) {
  const far = Math.sqrt(x * x + y * y + (z + 0.04) * (z + 0.04)) - 0.085;
  if (far > 0.028) return far;
  let d = capsule(palm[0], x, y, z);
  for (let i = 1; i < palm.length; i++) d = smin(d, capsule(palm[i], x, y, z), 0.0085);
  return d;
}

// The points along a finger curled by angles [knuckle, middle, tip] (radians).
function fingerPoints(f, curl) {
  const out = [V(f.at)];
  let a = 0;
  for (let j = 0; j < 3; j++) {
    a += curl[j];
    const c = Math.cos(a);
    out.push(new THREE.Vector3(Math.sin(f.splay) * c, -Math.sin(a), -Math.cos(f.splay) * c).multiplyScalar(f.bones[j]).add(out[j]));
  }
  return out;
}

const boneRadius = (r, j) => r * [1, 0.94, 0.88, 0.78][j];

// Curl one finger round what's held (pure; `free(x, y, z)` is the room left at
// a hand-space point): each joint in turn, from open, until its bone touches.
export function wrapFinger(f, free, start = -0.3) {
  const curl = [start, 0.06, 0.04];
  const clear = (from) => {
    const p = fingerPoints(f, curl);
    for (let j = from; j < 3; j++) {
      const r = boneRadius(f.r, j + 1) - 0.0012; // skin gives a little
      for (const t of [0.35, 0.7, 1]) {
        if (free(p[j].x + (p[j + 1].x - p[j].x) * t, p[j].y + (p[j + 1].y - p[j].y) * t, p[j].z + (p[j + 1].z - p[j].z) * t) < r) return false;
      }
    }
    return true;
  };
  const step = 0.04;
  for (let j = 0; j < 3; j++) {
    while (curl[j] < CURL_LIMIT[j] && clear(j)) curl[j] += step;
    curl[j] -= step;
  }
  return curl;
}

// The thumb, from the way it's posed (dirs: its three bones, unit, hand space): the first bone stays (it's the ball of
// the thumb), the others close on whatever's nearest, or back off it if they're posed inside it (pure).
export function wrapThumb(points0, dirs, free, limit = THUMB_LIMIT) {
  const points = [points0, dirs[0].clone().multiplyScalar(THUMB.bones[0]).add(points0)];
  const ahead = dirs.map((d) => d.clone());
  const p = new THREE.Vector3();
  const e = 0.002;
  for (let j = 1; j < 3; j++) {
    const from = points[j];
    const room = (d) => {
      let least = Infinity;
      for (const t of j === 1 ? [0.4, 0.7, 1] : [0.5, 1]) {
        p.copy(d).multiplyScalar(THUMB.bones[j] * t).add(from);
        least = Math.min(least, free(p.x, p.y, p.z) - (THUMB.radii[j] + (THUMB.radii[j + 1] - THUMB.radii[j]) * t));
      }
      return least;
    };
    // The way to it: down the slope of the room left, square to the bone.
    p.copy(ahead[j]).multiplyScalar(THUMB.bones[j]).add(from);
    const { x, y, z } = p;
    const to = new THREE.Vector3(free(x - e, y, z) - free(x + e, y, z), free(x, y - e, z) - free(x, y + e, z), free(x, y, z - e) - free(x, y, z + e));
    const axis = new THREE.Vector3().crossVectors(ahead[j], to);
    if (axis.lengthSq() > 1e-12) {
      axis.normalize();
      const start = room(ahead[j]);
      const step = start > 0 ? 0.04 : -0.04;
      const d = new THREE.Vector3();
      let a = 0;
      while (Math.abs(a + step) < limit && room(d.copy(ahead[j]).applyAxisAngle(axis, a + step)) > 0 === start > 0) a += step;
      if (start <= 0) a += step; // the first that's clear
      for (let k = j; k < 3; k++) ahead[k].applyAxisAngle(axis, a);
    }
    points.push(ahead[j].clone().multiplyScalar(THUMB.bones[j]).add(from));
  }
  return points;
}

// One capsule per bone, a little thinner between the joints than at them.
function boneCapsules(points, radii) {
  const out = [];
  for (let j = 0; j < points.length - 1; j++) {
    const a = points[j];
    const b = points[j + 1];
    const m = a.clone().lerp(b, 0.55);
    const rm = ((radii[j] + radii[j + 1]) / 2) * 0.93;
    out.push([a.x, a.y, a.z, m.x, m.y, m.z, radii[j], rm], [m.x, m.y, m.z, b.x, b.y, b.z, rm, radii[j + 1]]);
  }
  return out;
}

// The hand's axes in weapon space for a hold: ex, ey, ez (hand x, y, z) and
// the wrist's place. A left hand's axes are a mirror image.
export function handFrame(hold) {
  const ey = V(hold.palm).normalize().negate();
  const ez = V(hold.fingers).negate();
  ez.addScaledVector(ey, -ez.dot(ey)).normalize();
  const ex = new THREE.Vector3().crossVectors(ey, ez);
  if (hold.side === 'left') ex.negate();
  const s = hold.scale ?? 1;
  const wrist = V(hold.at).addScaledVector(ex, -PALM_AT[0] * s).addScaledVector(ey, -PALM_AT[1] * s).addScaledVector(ez, -PALM_AT[2] * s);
  return { ex, ey, ez, wrist, s };
}

// A grid of points (rows of `cols`, wrapping round) as triangles.
function gridIndex(rows, cols, wrap, flip) {
  const index = [];
  const n = wrap ? cols : cols - 1;
  for (let i = 0; i < rows - 1; i++) {
    for (let k = 0; k < n; k++) {
      const a = i * cols + k;
      const b = i * cols + ((k + 1) % cols);
      const c = a + cols;
      const d = b + cols;
      if (flip) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  return index;
}

// The hand for a hold, as one geometry (position, normal, uv, color) in the
// weapon's axes with the wrist at 0, and the wrist's place in weapon space.
// look: config.viewModel.hands ({ skin, flush, nail, light... }).
export function buildHand(hold, look) {
  const frame = handFrame({ ...hold, scale: look.scale });
  const { ex, ey, ez, wrist, s } = frame;
  const flip = hold.side === 'left';
  // Hand space -> weapon space, and directions back.
  const toWeapon = (x, y, z, out) => out.copy(wrist).addScaledVector(ex, x * s).addScaledVector(ey, y * s).addScaledVector(ez, z * s);
  const toHand = (v) => new THREE.Vector3(v.dot(ex), v.dot(ey), v.dot(ez));
  const w = new THREE.Vector3();
  const free = (x, y, z) => {
    toWeapon(x, y, z, w);
    return heldDistance(hold.held, w.x, w.y, w.z) / s;
  };

  // The fingers wrap themselves; the thumb's posed, then closes on what's held or the fingers under it.
  const dirs = hold.thumb.map((d) => toHand(V(d).normalize()));
  const palm = palmBones([V(THUMB.at), dirs[0].clone().multiplyScalar(THUMB.bones[0]).add(V(THUMB.at))]);
  const chains = FINGERS.map((f, i) => {
    const room = (x, y, z) => Math.min(free(x, y, z), z < -0.074 ? 1 : palmDistance(palm, x, y, z) + 0.002);
    const curl = hold.curl?.[i] ?? wrapFinger(f, room);
    const points = fingerPoints(f, curl);
    const radii = points.map((_, j) => boneRadius(f.r, j));
    const side = new THREE.Vector3(Math.cos(f.splay), 0, Math.sin(f.splay));
    return { points, radii, side, bones: boneCapsules(points, radii) };
  });
  const tr = THUMB.radii;
  const thumb = wrapThumb(V(THUMB.at), dirs, (x, y, z) => {
    let d = free(x, y, z);
    for (const c of chains) for (const b of c.bones) d = Math.min(d, capsule(b, x, y, z));
    return d;
  }, hold.thumbLimit);
  const nailUp = toHand(V(hold.nail ?? [0, 1, 0]));
  chains.push({ points: thumb, radii: tr, side: null, up: nailUp, bones: boneCapsules(thumb, tr).slice(2), thumb: true });

  // The palm run into the first bone of each finger.
  const heel = (x, y, z) => {
    let d = palmDistance(palm, x, y, z);
    for (const c of chains) d = smin(d, Math.min(capsule(c.bones[0], x, y, z), capsule(c.bones[1], x, y, z)), c.thumb ? 0.006 : 0.009);
    return d;
  };

  // The field one finger's surface follows: itself run into the palm.
  const own = (c, x, y, z) => {
    let d = Math.min(capsule(c.bones[0], x, y, z), capsule(c.bones[1], x, y, z));
    d = smin(palmDistance(palm, x, y, z), d, c.thumb ? 0.006 : 0.009);
    for (let j = 2; j < c.bones.length; j++) d = smin(d, capsule(c.bones[j], x, y, z), 0.0022);
    return d;
  };
  for (const c of chains) {
    c.mid = c.points[1].clone().lerp(c.points[2], 0.5);
    c.reach = Math.max(...c.points.map((p) => p.distanceTo(c.mid))) + 0.013;
  }
  const all = (x, y, z) => {
    let d = Math.min(free(x, y, z), palmDistance(palm, x, y, z));
    for (const c of chains) {
      const dx = x - c.mid.x;
      const dy = y - c.mid.y;
      const dz = z - c.mid.z;
      const far = d + c.reach;
      if (far < 0 || dx * dx + dy * dy + dz * dz > far * far) continue;
      for (let j = 0; j < c.bones.length; j++) d = Math.min(d, capsule(c.bones[j], x, y, z));
    }
    return d;
  };

  const parts = [];
  const skin = new THREE.Color(look.skin);
  const flush = new THREE.Color(look.flush);
  const n = new THREE.Vector3();
  const nw = new THREE.Vector3();
  const e = 0.0007;
  // Points on a surface (hand space) -> a shaded piece. tint(i) -> { flush 0..1, dark }.
  const piece = (points, field, index, tint, lift = 0, base = skin) => {
    const pos = new Float32Array(points.length * 3);
    const nor = new Float32Array(points.length * 3);
    const col = new Float32Array(points.length * 3);
    const c = new THREE.Color();
    points.forEach((p, i) => {
      // The way out of the surface, from four points round this one.
      const f0 = field(p.x + e, p.y - e, p.z - e);
      const f1 = field(p.x - e, p.y - e, p.z + e);
      const f2 = field(p.x - e, p.y + e, p.z - e);
      const f3 = field(p.x + e, p.y + e, p.z + e);
      n.set(f0 - f1 - f2 + f3, f2 + f3 - f0 - f1, f1 + f3 - f0 - f2).normalize();
      // Creases and contact: how much is close by, looking out along the normal.
      let shut = 0;
      for (const h of REACH) shut += Math.max(0, h - all(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h)) / h;
      const open = Math.max(0.28, 1 - shut * look.crease);
      toWeapon(p.x + n.x * lift, p.y + n.y * lift, p.z + n.z * lift, w).sub(wrist);
      nw.set(0, 0, 0).addScaledVector(ex, n.x).addScaledVector(ey, n.y).addScaledVector(ez, n.z);
      const t = tint(i, p);
      const light = (look.light.base + look.light.top * nw.y + look.light.side * nw.x + look.light.back * nw.z) * open * (1 - (t.dark ?? 0));
      c.copy(base).lerp(flush, (t.flush ?? 0) * 0.55 + (1 - open) * 0.35).multiplyScalar(light);
      w.toArray(pos, i * 3);
      nw.toArray(nor, i * 3);
      c.toArray(col, i * 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(points.length * 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(index);
    parts.push(g);
  };

  // The palm and the wrist: out from its middle line to the skin (or a little
  // way into a finger, where that's in the way: the finger covers it).
  {
    const cols = 22;
    const rows = [];
    for (const a of [-1.565, -0.9, -0.45]) rows.push([WRIST_END, a, 0.05]);
    for (const z of [WRIST_END, 0.0, -0.007, -0.015, -0.026, -0.038, -0.05, -0.061, -0.07]) rows.push([z, 0, 0.05]);
    for (const a of [0.45, 0.9, 1.565]) rows.push([-0.07, a, 0.034]);
    const points = [];
    for (const [z, tilt, far] of rows) {
      for (let k = 0; k < cols; k++) {
        const a = (k / cols) * Math.PI * 2;
        n.set(Math.cos(a) * Math.cos(tilt), Math.sin(a) * 0.55 * Math.cos(tilt), -Math.sin(tilt)).normalize();
        let d = 0.004;
        for (let i = 0; i < 24 && d < far; i++) {
          const gap = heel(n.x * d, n.y * d - 0.002, z + n.z * d);
          if (gap > -1e-4) break;
          d = Math.min(far, d - gap);
        }
        points.push(new THREE.Vector3(n.x * d, n.y * d - 0.002, z + n.z * d));
      }
    }
    // The back of the hand: redder over the knuckles, a shade darker between the cords.
    const cords = (p) => {
      if (p.y < 0.004 || p.z > -0.03) return 0;
      let near = 1;
      for (const f of FINGERS) near = Math.min(near, Math.abs(p.x - f.at[0] * (0.35 + (0.65 * p.z) / f.at[2])) / 0.0095);
      return near * Math.min(1, (-0.03 - p.z) / 0.03);
    };
    piece(points, heel, gridIndex(rows.length, cols, true, flip), (i, p) => ({ dark: cords(p) * look.cords, flush: Math.max(0, 1 - Math.abs(p.z + 0.09) / 0.022) * (p.y > 0 ? 0.9 : 0.2) }));
  }

  // Fingers and thumb: rings along the bones, square across each joint, and a dome at the tip.
  const cols = 10;
  for (const c of chains) {
    const field = (x, y, z) => own(c, x, y, z);
    const dirs = [];
    for (let j = 0; j < 3; j++) dirs.push(c.points[j + 1].clone().sub(c.points[j]).normalize());
    // The back of the finger at a point where it runs along t.
    const across = (t) => (c.side ? new THREE.Vector3().crossVectors(c.side, t) : c.up.clone().addScaledVector(t, -c.up.dot(t))).normalize();
    const rings = [];
    rings.push([c.points[0].clone().addScaledVector(dirs[0], -0.012), dirs[0], c.radii[0] * 0.5, 0, true]); // buried in the palm
    for (let j = 0; j < 3; j++) {
      const bend = j > 0 ? dirs[j].clone().add(dirs[j - 1]).normalize() : dirs[0];
      rings.push([c.points[j].clone(), bend, c.radii[j], c.thumb && j === 0 ? 0 : 1]);
      for (const t of [0.22, 0.5, 0.78]) rings.push([c.points[j].clone().lerp(c.points[j + 1], t), dirs[j], c.radii[j] + (c.radii[j + 1] - c.radii[j]) * t, 0]);
    }
    const rt = c.radii[3];
    rings.push([c.points[3].clone(), dirs[2], rt, 0.3]);
    for (const a of [0.45, 0.95, 1.35, 1.565]) rings.push([c.points[3].clone().addScaledVector(dirs[2], Math.sin(a) * rt), dirs[2], Math.cos(a) * rt, 0.5]);
    const points = [];
    const flushes = [];
    for (const [at, t, r, red, buried] of rings) {
      const up = across(t);
      const side = new THREE.Vector3().crossVectors(up, t).normalize();
      for (let k = 0; k < cols; k++) {
        const a = (k / cols) * Math.PI * 2;
        const dir = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        const p = at.clone().addScaledVector(dir, r);
        let moved = 0;
        if (!buried) {
          for (let i = 0; i < 5; i++) {
            const gap = field(p.x, p.y, p.z);
            const move = Math.max(-0.004, Math.min(0.012 - moved, -gap));
            moved += move;
            p.addScaledVector(dir, move);
          }
        }
        points.push(p);
        flushes.push(red * (0.45 + 0.55 * Math.max(0, Math.sin(a)))); // redder over the knuckles
      }
    }
    piece(points, field, gridIndex(rings.length, cols, true, flip), (i) => ({ flush: flushes[i] }));
    // The nail: a small plate on the last bone's back.
    const up = across(dirs[2]);
    const side = new THREE.Vector3().crossVectors(up, dirs[2]).normalize();
    const nail = [];
    const edge = [];
    const long = c.thumb ? 0.0125 : 0.01;
    for (let i = 0; i < 4; i++) {
      for (let k = 0; k < 5; k++) {
        const a = (k / 4 - 0.5) * (c.thumb ? 1.75 : 1.9);
        const dir = up.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
        const at = c.points[3].clone().addScaledVector(dirs[2], (i / 3) * long - long * 0.72 - Math.abs(a) * 0.0012 * (i === 3 ? 1.6 : 0));
        const p = at.addScaledVector(dir, rt);
        for (let q = 0; q < 3; q++) p.addScaledVector(dir, -field(p.x, p.y, p.z));
        nail.push(p);
        edge.push(i === 0 || k === 0 || k === 4 ? 0.4 : 0.18);
      }
    }
    piece(nail, field, gridIndex(4, 5, false, flip), (i) => ({ dark: edge[i] }), 0.0005, new THREE.Color(look.nail));
  }

  const geometry = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return { geometry, wrist };
}

// The forearm, from the wrist (z = 0) back along +z to the elbow: the bare
// wrist, a buttoned cuff, the cloth bunched above it and folding up the arm.
// Its own up is +y (the light), whichever arm it's on. look: config.viewModel.hands.
export function buildSleeve(look, side) {
  const L = look.sleeve;
  const cols = 22;
  const m = side === 'left' ? -1 : 1;
  const cloth = new THREE.Color(L.color);
  const cuffColor = new THREE.Color(L.cuff);
  const dark = new THREE.Color(L.inside);
  // [z, radius, colour, darker]: the cuff's mouth (rolled in, dark), its band, then the arm.
  const skin = new THREE.Color(look.skin);
  const w = L.bare; // the bare wrist's radius
  const rows = [
    [-0.019, w * 0.3, skin, 0], // a ball inside the hand's wrist: bent, the two stay joined
    [-0.014, w * 0.72, skin, 0],
    [-0.004, w * 0.96, skin, 0],
    [0.012, w * 0.98, skin, 0],
    [0.027, w, skin, 0.05],
    [L.cuffAt - 0.004, w * 1.06, skin, 0.35],
    [L.cuffAt + 0.004, w * 1.07, dark, 0.7],
    [L.cuffAt + 0.002, L.wrist * 0.92, dark, 0.45],
    [L.cuffAt, L.wrist, cuffColor, 0.1],
    [L.cuffAt + 0.003, L.wrist * 1.045, cuffColor, 0],
    [L.cuffAt + 0.021, L.wrist * 1.06, cuffColor, 0],
    [L.cuffAt + 0.044, L.wrist * 1.07, cuffColor, 0],
    [L.cuffAt + 0.047, L.wrist * 1.05, cuffColor, 0.35],
    [L.cuffAt + 0.05, L.wrist * 1.06, cloth, 0.3],
  ];
  const from = L.cuffAt + 0.056;
  const n = 26;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const z = from + (L.length - from) * t;
    // Out to the thick of the forearm by halfway, then in a little to the elbow.
    const u = Math.min(1, t / 0.52);
    const v = Math.max(0, (t - 0.52) / 0.48);
    rows.push([z, L.wrist * 1.12 + (L.belly - L.wrist * 1.12) * Math.sin((u * Math.PI) / 2) + (L.elbow - L.belly) * v * v, cloth, 0]);
  }
  // Folds: ridges running round the arm at a slant, close and deep by the cuff
  // where the cloth bunches, long and shallow up the arm.
  const fold = (z, a) => {
    const u = z - L.cuffAt - 0.049;
    if (u < 0) return 0;
    const bunch = Math.exp(-u / 0.05);
    const slack = 1 - Math.exp(-u / 0.06);
    const under = 0.55 + 0.45 * Math.cos(a + 0.6 * m); // deeper on one side: cloth hangs
    const f1 = Math.sin(u * 185 + Math.sin(a * 2 + 0.7) * 1.5 + a * m) * bunch * 0.9;
    const f2 = Math.sin(u * 62 + Math.sin(a + 1.9) * 2.1 - a * m * 2) * slack;
    const f3 = Math.sin(u * 27 + a * m * 3 + 1.2) * slack * 0.6;
    const ridge = (f) => (1 - Math.abs(f)) * 1.4 - 0.7; // a crease is a sharp line, not a wave
    return L.fold * (f1 * 0.7 + ridge(f2) * 1.3 * under + f3 * 0.8);
  };
  const at = (z, r, a) => {
    const R = r + fold(z, a);
    return [Math.cos(a) * R * 1.05, Math.sin(a) * R * 0.95 - z * 0.03, z];
  };
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  for (const [z, r, hex, dim] of rows) {
    for (let k = 0; k < cols; k++) {
      const a = (k / cols) * Math.PI * 2;
      pos.push(...at(z, r, a));
      const hollow = Math.max(0, -fold(z, a) / L.fold) * 0.45;
      c.copy(hex).multiplyScalar((1 - dim) * (1 - hollow));
      col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(gridIndex(rows.length, cols, true, true));
  g.computeVertexNormals();
  const nor = g.attributes.normal;
  const li = look.light;
  for (let i = 0; i < nor.count; i++) {
    const light = li.base + li.top * nor.getY(i) + li.side * nor.getX(i);
    col[i * 3] *= light;
    col[i * 3 + 1] *= light;
    col[i * 3 + 2] *= light;
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(nor.count * 2), 2));
  // The cuff's button, on the outside.
  const button = new THREE.CylinderGeometry(0.0055, 0.006, 0.003, 9);
  const a = side === 'left' ? 2.35 : 0.8;
  button.rotateZ(a - Math.PI / 2).translate(Math.cos(a) * L.wrist * 1.13, Math.sin(a) * L.wrist * 1.03, L.cuffAt + 0.026);
  const bc = new THREE.Color(L.button);
  const bcol = [];
  for (let i = 0; i < button.attributes.position.count; i++) {
    const v = li.base + li.top * button.attributes.normal.getY(i);
    bcol.push(bc.r * v, bc.g * v, bc.b * v);
  }
  button.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 3));
  const out = mergeGeometries([g, button]);
  g.dispose();
  button.dispose();
  return out;
}
