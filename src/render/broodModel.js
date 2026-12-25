// The brood's cocoons (Dec 25; world/broodLayout.js, render/BroodRenderer.js): a metre of brown silk wound round and round
// something folded up inside it, thin enough in places that what's in there glows through; the same one torn open down
// the front, empty; and the web they're all hung in. The Mothman's browns, dark: the torch does the rest.
//
// A cocoon's frame: its length up y, its middle at the origin, the side it tears at +z. Colours in the vertices; aGlow:
// how much of the glow inside comes through there.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COCOON, BROOD_CRATES } from '../world/broodLayout.js';

const fract = (v) => v - Math.floor(v);
const hash = (a, b, c) => fract(Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453);
const ease = (t) => t * t * (3 - 2 * t);
function noise(x, y, z) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const u = ease(x - i);
  const v = ease(y - j);
  const w = ease(z - k);
  const mix = (a, b, t) => a + (b - a) * t;
  const at = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

// How wide it is, up its length (0 its foot .. 1 its top): fat low down, drawn in to a neck at the top.
const girth = (t) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, Math.max(0, t)), 0.78)), 0.62) * (1 - 0.22 * t);

// open: 0 whole, 1 torn down its front.
export function cocoonGeometry(colours, open = 0) {
  const silk = new THREE.Color(colours.silk);
  const dark = new THREE.Color(colours.silkDark);
  const inside = new THREE.Color(colours.inside);
  const L = COCOON.length;
  const R = COCOON.radius;
  const rows = 24;
  const cols = 22;
  const gap = open ? 0.62 : 0; // radians either side of the front, at its widest
  const pos = [];
  const col = [];
  const glow = [];
  const point = (i, j, inner) => {
    const t = i / rows;
    const torn = gap * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.12) / 0.78))), 0.7) * (0.75 + 0.5 * noise(t * 9, 3, 1));
    const a = torn + (j / cols) * (Math.PI * 2 - torn * 2);
    let r = R * Math.max(0.03, girth(t));
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    const y = (t - 0.5) * L;
    // What's folded in it: the ridges of its wings down the sides, a head at the top.
    r *= 1 + 0.2 * (noise(nx * 1.6 + 7, y * 4, nz * 1.6) - 0.5) + 0.05 * Math.cos(a * 4 + y * 3) * Math.sin(Math.PI * t);
    // The silk, wound on.
    const wind = Math.sin(y * 62 + a * 1.0 + noise(nx * 3, y * 7, nz * 3) * 3.5);
    r += 0.0055 * wind;
    if (open) {
      // Its lips turned out, the whole shell slumped.
      const lip = Math.max(0, 1 - Math.min(j, cols - j) / 2.6) * Math.sin(Math.PI * t);
      r *= 0.94 + 0.34 * lip;
    }
    if (inner) r *= 0.93;
    const shade = 0.62 + 0.38 * noise(nx * 5 + 2, y * 9, nz * 5);
    const c = inner ? inside.clone() : silk.clone().lerp(dark, 0.32 + 0.3 * Math.max(0, -wind) + 0.35 * noise(nx * 2, y * 3 + 4, nz * 2)).multiplyScalar(shade * (0.72 + 0.28 * t));
    // Thin places: the glow inside, mottled, veined, never at the ends.
    const thin = Math.max(0, noise(nx * 2.3 + 11, y * 5.2, nz * 2.3) - 0.36) * 1.9;
    const vein = Math.pow(1 - Math.abs(Math.sin(a * 3 + noise(nx * 2, y * 6, nz * 2) * 5)), 6);
    const g = inner || open ? 0 : Math.sin(Math.PI * t) * Math.max(0, thin * (1 - 0.75 * vein) * (0.7 + 0.3 * wind));
    return { p: [nx * r, y, nz * r], c: [c.r, c.g, c.b], g };
  };
  const tri = (...v) => {
    for (const q of v) {
      pos.push(...q.p);
      col.push(...q.c);
      glow.push(q.g);
    }
  };
  for (const inner of open ? [false, true] : [false]) {
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = point(i, j, inner);
        const b = point(i, j + 1, inner);
        const c = point(i + 1, j + 1, inner);
        const d = point(i + 1, j, inner);
        if (inner) {
          tri(a, c, b);
          tri(a, d, c);
        } else {
          tri(a, b, c);
          tri(a, c, d);
        }
      }
    }
  }
  if (open) {
    // Rags of it hanging off the tear.
    for (let k = 0; k < 7; k++) {
      const t = 0.24 + k * 0.085;
      const side = k % 2 ? 1 : -1;
      const x = side * 0.17;
      const y = (t - 0.5) * L;
      const z = R * 0.86;
      const len = 0.1 + 0.14 * hash(k, 2, 5);
      const c = dark.clone().lerp(silk, 0.3 * hash(k, 1, 1));
      const v = (px, py, pz) => ({ p: [px, py, pz], c: [c.r, c.g, c.b], g: 0 });
      const [p, q, r2] = [v(x, y + 0.03, z), v(x + side * 0.05, y - 0.03, z - 0.03), v(x + side * 0.03, y - len, z + 0.05)];
      tri(p, q, r2);
      tri(p, r2, q);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
  smoothNormals(g);
  return g;
}

// Normals shared by every vertex in the same place facing much the same way (the shell's smooth, its two faces aren't one).
function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const sums = new Map();
  const key = (i, s) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)},${s}`;
  const side = (i) => (p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i) >= 0 ? 1 : 0);
  const keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = key(i, side(i));
    keys.push(k);
    const s = sums.get(k) ?? new THREE.Vector3();
    s.x += n.getX(i);
    s.y += n.getY(i);
    s.z += n.getZ(i);
    sums.set(k, s);
  }
  for (const s of sums.values()) s.normalize();
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(keys[i]);
    n.setXYZ(i, s.x, s.y, s.z);
  }
}

// The web: ropes of silk from the cocoons to whatever's near, and over the crates, in the container's frame.
// layout: broodLayout()'s, floor: the container's floor over the ground. top: its lintel over the ground.
export function webGeometry(colours, layout, floor, top) {
  const silk = new THREE.Color(colours.silk);
  const dark = new THREE.Color(colours.silkDark);
  const parts = [];
  const up = new THREE.Vector3(0, 1, 0);
  let n = 0;
  const strand = (a, b, r0, r1, sag = 0.06) => {
    n++;
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag * a.distanceTo(b);
    const c = dark.clone().lerp(silk, hash(n, 4, 9) * 0.8).multiplyScalar(0.8);
    for (const [p, q, u, w] of [[a, mid, r0, (r0 + r1) / 2.6], [mid, b, (r0 + r1) / 2.6, r1]]) {
      const dir = q.clone().sub(p);
      const len = dir.length();
      if (len < 1e-3) continue;
      const g = new THREE.CylinderGeometry(w, u, len, 4, 1, true).translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize())).translate(p.x, p.y, p.z);
      g.deleteAttribute('uv');
      const flat = g.toNonIndexed();
      const cols = new Float32Array(flat.getAttribute('position').count * 3);
      for (let i = 0; i < cols.length; i += 3) c.toArray(cols, i);
      flat.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      parts.push(flat);
    }
  };
  const at = (c) => new THREE.Vector3(c.x, c.y + (c.base === 'floor' ? floor : 0), c.z);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  layout.forEach((c, i) => {
    const m = at(c);
    const h = (COCOON.length * c.size) / 2;
    const head = V(m.x, m.y + h * 0.92, m.z);
    if (c.hang) {
      const roof = c.inside ? floor + 2.5 : top;
      strand(head, V(c.x, roof, c.z), 0.03, 0.045, 0);
      for (let k = 0; k < 3; k++) strand(head, V(c.x + (hash(i, k, 1) - 0.5) * 0.9, roof, c.z + (hash(i, k, 2) - 0.5) * (c.inside ? 0.9 : 0.2)), 0.012, 0.02, 0.04);
      if (c.inside) strand(V(m.x, m.y, m.z), V(Math.sign(c.x || 1) * 1.13, m.y + (hash(i, 7, 1) - 0.3) * 0.7, c.z + 0.2), 0.01, 0.018, 0.08);
    } else {
      // Stuck down round its foot, and up to its neighbours.
      const foot = V(m.x, m.y - h * 0.8, m.z);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + i;
        strand(foot, V(foot.x + Math.sin(a) * 0.42, Math.max(0.02, foot.y - 0.16 - 0.1 * hash(i, k, 3)), foot.z + Math.cos(a) * 0.42), 0.016, 0.01, 0.02);
      }
    }
    // To the two nearest of the rest.
    const near = layout
      .map((o, j) => ({ o, j, d: at(o).distanceTo(m) }))
      .filter((e) => e.j !== i && e.o.inside === c.inside)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    for (const { o, j } of near) if (j > i || hash(i, j, 5) > 0.5) strand(V(m.x, m.y + h * (0.2 + 0.4 * hash(i, j, 1)), m.z), V(o.x, at(o).y + h * (0.1 + 0.4 * hash(i, j, 2)), o.z), 0.011, 0.011, 0.1);
  });
  // From the lintel and the open door down over the crates.
  for (let k = 0; k < 16; k++) {
    const x = -1.25 + 2.5 * hash(k, 1, 3);
    const [cx, cz, , lift] = BROOD_CRATES[k % BROOD_CRATES.length];
    strand(V(x, top - 0.02, 3.1), V(cx + (hash(k, 2, 3) - 0.5) * 1.1, 1.1 + lift, cz + (hash(k, 3, 3) - 0.5) * 0.8), 0.014, 0.009, 0.07);
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}
