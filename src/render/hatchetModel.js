// The hatchet (Dec 25): a camp hatchet, a hickory handle with a bit of a curve to it and a drop-forged head, its paint red
// once, the edge and the poll worn back to steel; and round the end of the handle (what's left sticking out, wherever it
// lands) a band of blaze-orange reflective tape, as people do who've lost one. One shape for Tom's hand, the air, and
// wherever one's stuck.
//
// Its frame: the handle up y, the head at the top, the edge toward -z; the middle of the handle at the origin. Metres.
// Colours are baked in; `light` bakes the light in too (Tom's hand has no lights: player/ViewModel.js).

import * as THREE from 'three';

export const HATCHET = { edge: { x: 0, y: 0.158, z: -0.108 }, hang: 0.137, butt: -0.18, tape: { from: -0.168, to: -0.108 } }; // the middle of its edge; the head's underside; the handle's end

const fract = (v) => v - Math.floor(v);
const noise = (a, b, c = 0) => fract(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// Rings of points joined up: [[x, y, z] ...] each; ends closed.
function loft(rings, paint, out) {
  const tri = (a, b, c) => {
    out.pos.push(...a, ...b, ...c);
    for (const p of [a, b, c]) out.col.push(...paint(p[0], p[1], p[2]));
  };
  for (let i = 0; i + 1 < rings.length; i++) {
    const n = rings[i].length;
    for (let j = 0; j < n; j++) {
      const a = rings[i][j];
      const b = rings[i][(j + 1) % n];
      const c = rings[i + 1][(j + 1) % n];
      const d = rings[i + 1][j];
      tri(a, b, c);
      tri(a, c, d);
    }
  }
  for (const [ring, back] of [[rings[0], true], [rings.at(-1), false]]) {
    for (let j = 1; j + 1 < ring.length; j++) (back ? tri(ring[0], ring[j + 1], ring[j]) : tri(ring[0], ring[j], ring[j + 1]));
  }
}

export function hatchetGeometry({ light = null, look }) {
  const c = Object.fromEntries(Object.entries(look).map(([k, v]) => [k, new THREE.Color(v)]));
  const out = { pos: [], col: [] };

  // ---- the handle: an oval, swelling at the butt, a slight belly to it ----
  const sides = 10;
  const rings = [];
  const N = 13;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const y = lerp(HATCHET.butt, 0.196, t);
    const bend = 0.010 * Math.sin((t - 0.12) * Math.PI * 1.5) * (1 - smooth(Math.max(0, (t - 0.6) / 0.4)));
    const swell = 1 + 0.42 * (1 - smooth(Math.min(1, t / 0.14))) - 0.1 * Math.sin(Math.min(1, t / 0.75) * Math.PI);
    const rx = 0.0122 * lerp(swell, 0.92, smooth(Math.max(0, (t - 0.55) / 0.45)));
    const rz = 0.0185 * lerp(swell, 0.95, smooth(Math.max(0, (t - 0.55) / 0.45)));
    rings.push(Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * Math.PI * 2;
      return [Math.cos(a) * rx, y, -Math.sin(a) * rz + bend];
    }));
  }
  loft(rings, (x, y, z) => {
    const grain = 0.82 + 0.3 * noise(Math.round(x * 900), Math.round(z * 700));
    const hand = smooth(Math.max(0, 1 - Math.abs(y + 0.09) / 0.09)); // dark where it's been held
    const k = grain * (1 - 0.38 * hand);
    return [c.wood.r * k, c.wood.g * k, c.wood.b * k];
  }, out);

  // ---- the tape: a sleeve, a hair prouder than the wood ----
  const sleeve = [];
  for (let i = 0; i <= 2; i++) {
    const y = lerp(HATCHET.tape.from, HATCHET.tape.to, i / 2);
    const t = (y - HATCHET.butt) / (0.196 - HATCHET.butt);
    const bend = 0.010 * Math.sin((t - 0.12) * Math.PI * 1.5);
    const swell = 1.1 * (1 + 0.42 * (1 - smooth(Math.min(1, t / 0.14))) - 0.1 * Math.sin(Math.min(1, t / 0.75) * Math.PI));
    sleeve.push(Array.from({ length: sides }, (_, j) => {
      const a = (j / sides) * Math.PI * 2;
      return [Math.cos(a) * 0.0122 * swell, y, -Math.sin(a) * 0.0185 * swell + bend];
    }));
  }
  loft(sleeve, () => [c.tape.r, c.tape.g, c.tape.b], out);

  // ---- the head, from the poll to the edge ----
  const head = [];
  const M = 13;
  for (let i = 0; i <= M; i++) {
    const t = i / M;
    const z = lerp(0.036, -0.103, t);
    const eye = Math.exp(-(((z - 0.002) / 0.02) ** 2)); // it swells round the handle
    const thin = t < 0.3 ? 1 : 1 - smooth((t - 0.3) / 0.7) * 0.955;
    const hx = 0.0115 * thin + 0.006 * eye;
    const flare = smooth(Math.max(0, (t - 0.42) / 0.58));
    const top = 0.183 + 0.013 * flare - 0.003 * Math.sin(t * Math.PI);
    const bottom = 0.140 - 0.030 * flare + 0.002 * Math.sin(Math.min(1, t / 0.5) * Math.PI); // the beard
    const cut = Math.min(0.0045, hx * 0.7);
    const bow = (y) => (t > 0.8 ? -0.007 * ((t - 0.8) / 0.2) * (1 - ((y - (top + bottom) / 2) / ((top - bottom) / 2)) ** 2) : 0); // the edge is a curve
    const mid = (top + bottom) / 2;
    const q = [[-hx + cut, top], [hx - cut, top], [hx, top - cut], [hx, lerp(top, mid, 0.5)], [hx, mid], [hx, lerp(bottom, mid, 0.5)], [hx, bottom + cut], [hx - cut, bottom], [-hx + cut, bottom], [-hx, bottom + cut], [-hx, lerp(bottom, mid, 0.5)], [-hx, mid], [-hx, lerp(top, mid, 0.5)], [-hx, top - cut]];
    head.push(q.map(([x, y]) => [x, y, z + bow(y)]));
  }
  loft(head, (x, y, z) => {
    const chip = noise(Math.round(y * 260), Math.round(z * 240), x > 0 ? 1 : 2);
    const worn = z < -0.074 - 0.008 * noise(Math.round(y * 190), 3) || z > 0.031 || chip > 0.9;
    const edge = z < -0.094;
    const k = worn ? 0.78 + 0.34 * noise(Math.round(y * 420), Math.round(z * 130), 5) : 0.8 + 0.35 * chip;
    const p = edge ? c.edge : worn ? c.steel : c.paint;
    return [p.r * k, p.g * k, p.b * k];
  }, out);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.computeVertexNormals();
  // The handle's round, so it's smooth; the head's faces are flat.
  const nHandle = ((N * sides * 2) + (sides - 2) * 2) * 3;
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const sum = new Map();
  const key = (i) => `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;
  for (let i = 0; i < N * sides * 6; i++) {
    const s = sum.get(key(i)) ?? sum.set(key(i), new THREE.Vector3()).get(key(i));
    s.add(new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)));
  }
  for (let i = 0; i < Math.min(nHandle, N * sides * 6); i++) {
    const s = sum.get(key(i)).clone().normalize();
    nor.setXYZ(i, s.x, s.y, s.z);
  }
  if (light) {
    for (let i = 0; i < pos.count; i++) {
      const k = light(nor.getX(i), nor.getY(i), nor.getZ(i));
      for (let j = 0; j < 3; j++) out.col[i * 3 + j] *= k;
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.count * 2), 2));
  return g;
}

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const q1 = new THREE.Quaternion();
const v1 = new THREE.Vector3();

// How it lies (pure): fills pos and quat. point: where its edge is bitten in, or (hung) the middle of its handle.
//  - 'stuck': in the ground or the top of a stump: the edge down, the handle up and leaning the way `yaw` faces.
//  - 'wall': in something upright, thrown the way `yaw` faces: the edge in it, the handle down.
//  - 'hung': on its pegs, the handle down, its broad side to `yaw`.
export function hatchetPose(kind, point, yaw, pos, quat, tilt = 0) {
  if (kind === 'hung') {
    quat.setFromAxisAngle(Y, yaw - Math.PI / 2);
    pos.copy(point);
    return;
  }
  const pitch = kind === 'wall' ? 0.12 + tilt : -2.3 + tilt;
  quat.setFromAxisAngle(Y, kind === 'wall' ? yaw + Math.PI : yaw).multiply(q1.setFromAxisAngle(X, pitch));
  // Sunk in a little past the edge.
  v1.set(HATCHET.edge.x, HATCHET.edge.y, HATCHET.edge.z + 0.022).applyQuaternion(quat);
  pos.copy(point).sub(v1);
}
