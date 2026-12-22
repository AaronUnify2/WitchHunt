// The Pruitts' family plot (Nov 24, Aaron: "just a few headstones, no fences or anything like that ... a big dead
// tree in the center of the family cemetery, like a big dead tree"). Built in the clearing's own frame (its centre
// at the origin, unturned: x east, z north), one static mesh.
//  - Dec 22 (Aaron: "a big, tall, dead, creepy tree"): in place of Dec 9's weeping willow. A bare old trunk, fluted and
//    twisted, on roots that claw out through the graves, a split hollow in its face, broken off at the top; four great
//    limbs reaching out and crooking down at the ends (config familyPlot.tree.limbs), each with a rope wound round it
//    (the Hanged's: encounters/FamilyPlot.js draws them); over them a crown of bare branches forking down to twigs;
//    old empty nooses left on it. One mesh with the stones.
//  - Six headstones round it (config familyPlot.stones): round-topped, a cross, a square one, a small one; leaning,
//    mossed, their lettering worn to lines; a low mound before each, and dead flowers on one.
// Returns { group, knots: [{ x, y, z }] (where each rope's tied, local), colliders: [{ x, z, r }], dispose }.

import * as THREE from 'three';
import { SetBuilder } from './setBuilder.js';
import { bakeParts } from './propKit.js';

const DEG = Math.PI / 180;

export function buildFamilyCemetery(cfg, { weather = null } = {}) {
  const k = cfg.look.colors;
  const b = new SetBuilder({ colors: k }, null, 91);
  const knots = deadTree(b, k, cfg.tree);
  const colliders = [{ x: 0, z: 0, r: cfg.tree.trunk[0] + 0.1 }];
  for (const s of cfg.stones) {
    stone(b, k, s);
    colliders.push({ x: s[0], z: s[1], r: 0.32 });
  }
  const geometry = bakeParts(b.parts, { weather, baseAt: () => 0, seed: 91 });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const group = new THREE.Group();
  group.name = 'familyCemetery';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return {
    group,
    knots,
    colliders,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// A limb swept through `pts` (Vector3s), its radius from r0 to r1 (a power of the way along), `sides` round. shape:
// (angle, s) => a factor on the radius (the flutes and flares of the trunk).
function sweep(pts, r0, r1, sides, { power = 1, shape = null } = {}) {
  const n = pts.length;
  const ring = [];
  const up = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    dir.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    if (Math.abs(dir.dot(up)) > 0.95) up.set(1, 0, 0);
    u.crossVectors(up, dir).normalize();
    v.crossVectors(dir, u);
    up.copy(v); // carried along: the rings never spin
    const s = i / (n - 1);
    const r = r0 + (r1 - r0) * Math.pow(s, power);
    const row = [];
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const k = r * (shape ? shape(a, s) : 1);
      row.push(pts[i].clone().addScaledVector(u, Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k));
    }
    ring.push(row);
  }
  const pos = [];
  const push = (...q) => q.forEach((p) => pos.push(p.x, p.y, p.z));
  for (let i = 0; i + 1 < n; i++) {
    for (let j = 0; j < sides; j++) {
      const j1 = (j + 1) % sides;
      push(ring[i][j], ring[i][j1], ring[i + 1][j1], ring[i][j], ring[i + 1][j1], ring[i + 1][j]);
    }
  }
  for (let j = 0; j < sides; j++) push(ring[n - 1][j], ring[n - 1][(j + 1) % sides], pts[n - 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A bare branch from `at` along `dir`, crooked, forking into thinner ones (`depth` more times), each bending `hook` down
// (or up) as it goes: a dead tree's claws.
function crooked(b, k, r, at, dir, len, r0, depth, hook = -0.05) {
  const segs = depth > 1 ? 6 : depth ? 4 : 3;
  const d = dir.clone().normalize();
  const pts = [at.clone()];
  const step = len / segs;
  for (let i = 0; i < segs; i++) {
    d.x += (r() - 0.5) * 0.75;
    d.z += (r() - 0.5) * 0.75;
    d.y += (r() - 0.5) * 0.6 + hook * (i / segs) * 2;
    d.normalize();
    pts.push(pts[i].clone().addScaledVector(d, step));
  }
  const sides = depth > 1 ? 6 : depth ? 4 : 3;
  b.put(sweep(pts, r0, r0 * (depth ? 0.32 : 0.12), sides), depth > 1 || r() < 0.6 ? k.bark : k.barkDark);
  if (!depth) return;
  const forks = depth > 1 ? 4 : 3;
  for (let i = 0; i < forks; i++) {
    const j = Math.min(segs, 2 + Math.floor((i / forks) * (segs - 1)) + (r() < 0.4 ? 1 : 0));
    const out = pts[j].clone().sub(pts[j - 1]).normalize();
    out.x += (r() - 0.5) * 1.9;
    out.z += (r() - 0.5) * 1.9;
    out.y += (r() - 0.35) * 0.9;
    crooked(b, k, r, pts[j], out, len * (0.42 + r() * 0.22), r0 * (1 - (j / segs) * 0.62) * 0.55, depth - 1, hook);
  }
}

function deadTree(b, k, t) {
  const r = () => b.rand();
  const [rb, rt] = t.trunk;
  // The trunk's line: a slow lean one way and back, broken off at the top.
  const line = (y) => V(Math.sin(y * 0.33) * 0.42 + y * 0.03, y, Math.sin(y * 0.24 + 1.1) * 0.5 - 0.44);
  const pts = Array.from({ length: 16 }, (_, i) => line((i / 15) * t.height));
  b.put(
    sweep(pts, rb, rt, 18, {
      power: 0.75,
      shape: (a, s) => {
        const w = a + s * Math.PI * 2 * t.twist;
        const foot = Math.exp(-s * t.height * 0.9);
        return 1 + 0.13 * Math.cos(5 * w) + 0.07 * Math.cos(11 * w + 1) + foot * (0.45 + 0.4 * Math.max(0, Math.cos(4 * a + 0.6)));
      },
    }),
    k.bark,
  );
  // Splinters where it broke.
  const top = pts[15];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const at = top.clone().add(V(Math.cos(a) * rt * 0.7, -0.1, Math.sin(a) * rt * 0.7));
    b.put(sweep([at, at.clone().add(V((r() - 0.5) * 0.2, 0.5 + r() * 1.1, (r() - 0.5) * 0.2))], 0.11, 0.01, 4), i % 2 ? k.barkPale : k.barkDark);
  }
  // Long scars where the bark's come away, and a split hollow in its face (toward the way in, -z).
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const y = 1.2 + r() * 8;
    const at = line(y);
    const rr = rb + (rt - rb) * Math.pow(y / t.height, 0.75);
    b.box(0.09 + r() * 0.08, 0.9 + r() * 1.6, 0.05, i % 3 ? k.barkPale : k.barkDark, at.x + Math.sin(a) * rr * 1.02, y, at.z + Math.cos(a) * rr * 1.02, a, 0, (r() - 0.5) * 0.25);
  }
  {
    const at = line(2.5);
    b.put(new THREE.SphereGeometry(1, 9, 7).scale(0.24, 0.85, 0.16), k.hollow, at.x + 0.05, 2.5, at.z - rb * 0.86, 0, 0.06, 0.12);
    for (const side of [-1, 1]) b.put(sweep([V(at.x + side * 0.1, 1.55, at.z - rb * 0.95), V(at.x + side * 0.34, 2.4, at.z - rb * 0.98), V(at.x + side * 0.12, 3.5, at.z - rb * 0.86)], 0.1, 0.06, 5), k.barkDark);
  }
  // The roots, clawing out over the ground and into it.
  for (let i = 0; i < t.roots; i++) {
    const a = (i / t.roots) * Math.PI * 2 + r() * 0.5;
    const len = 2.4 + r() * 1.8;
    const bend = (r() - 0.5) * 0.9;
    const at = (d, y, off = 0) => V(Math.sin(a + off) * d, y, Math.cos(a + off) * d);
    b.put(sweep([at(rb * 0.7, 0.75), at(rb * 1.35, 0.3, bend * 0.2), at(rb + len * 0.45, 0.16, bend * 0.6), at(rb + len, -0.12, bend)], 0.32, 0.07, 6), i % 2 ? k.bark : k.barkDark);
  }
  // The four limbs with the ropes on: out of the trunk, up, out, and crooked down at the end into claws.
  const knots = [];
  const wind = (x, y, z, rr, yaw) => {
    for (let i = 0; i < 3; i++) b.put(new THREE.TorusGeometry(rr + 0.02, 0.028, 5, 10), k.rope, x + Math.sin(yaw) * (i - 1) * 0.055, y, z + Math.cos(yaw) * (i - 1) * 0.055, yaw);
  };
  for (const L of t.limbs) {
    const yaw = L.yaw * DEG;
    const at = (d, y, off = 0) => V(Math.sin(yaw + off) * d, y, Math.cos(yaw + off) * d);
    const from = line(L.y - 1.9);
    const side = r() < 0.5 ? -1 : 1;
    const pts2 = [from, at(0.9, L.y - 1.0, 0.1 * side).add(V(from.x * 0.6, 0, from.z * 0.6)), at(L.reach * 0.45, L.y + 0.35, 0.16 * side), at(L.reach * 0.72, L.y + 0.05, -0.06 * side), at(L.reach, L.y + 0.12), at(L.reach + 0.9, L.y + 0.35, 0.08 * side), at(L.reach + 1.9, L.y - 0.35, 0.02)];
    b.put(sweep(pts2, 0.42, 0.07, 8), k.bark);
    wind(Math.sin(yaw) * L.reach, L.y + 0.12, Math.cos(yaw) * L.reach, 0.19, yaw);
    knots.push({ x: Math.sin(yaw) * L.reach, y: L.y, z: Math.cos(yaw) * L.reach });
    // Its claws: at the elbow, and off the end.
    const out = V(Math.sin(yaw), 0, Math.cos(yaw));
    for (let i = 0; i < 5; i++) crooked(b, k, r, pts2[i < 2 ? 2 : 6], out.clone().add(V((r() - 0.5) * 1.6, i < 2 ? 0.7 : (r() - 0.6) * 1.1, (r() - 0.5) * 1.6)), 1.3 + r() * 1.2, i < 2 ? 0.12 : 0.06, 1, -0.22);
  }
  // The crown: bare branches forking up and out, the lowest of them stubs and claws.
  for (let i = 0; i < t.crown; i++) {
    const s = i / (t.crown - 1);
    const y = t.height * (0.6 + s * 0.38);
    const a = i * 2.4 + r() * 0.5;
    const up = 0.35 + s * 1.1;
    crooked(b, k, r, line(y), V(Math.sin(a), up, Math.cos(a)), 4.6 - s * 1.3 + r() * 0.8, 0.27 - s * 0.1, 2, -0.04);
  }
  for (let i = 0; i < 5; i++) {
    const y = 3.6 + i * 0.8 + r() * 0.5;
    const a = 0.8 + i * 2.1;
    const rr = rb + (rt - rb) * Math.pow(y / t.height, 0.75);
    crooked(b, k, r, line(y).add(V(Math.sin(a) * rr * 0.8, 0, Math.cos(a) * rr * 0.8)), V(Math.sin(a), 0.25, Math.cos(a)), 1.0 + r() * 1.1, 0.13, i % 2, -0.1);
  }
  // The old nooses: an empty rope off a crooked limb of its own, its loop hanging open.
  for (const [yawDeg, reach, y, len] of t.nooses) {
    const yaw = yawDeg * DEG;
    const x = Math.sin(yaw) * reach;
    const z = Math.cos(yaw) * reach;
    const from = line(y - 0.9);
    b.put(sweep([from, V(x * 0.5, y - 0.1, z * 0.5), V(x, y, z), V(x * 1.3, y - 0.25, z * 1.3)], 0.17, 0.03, 6), k.barkDark);
    wind(x, y, z, 0.1, yaw);
    b.put(new THREE.CylinderGeometry(0.02, 0.02, len, 5, 1, true), k.ropeDark, x, y - len / 2, z);
    b.put(new THREE.TorusGeometry(0.16, 0.02, 5, 12).scale(0.8, 1.3, 1), k.ropeDark, x, y - len - 0.2, z, yaw + 0.6);
    b.put(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), k.ropeDark, x, y - len + 0.02, z);
  }
  return knots;
}

// A headstone: [x, z, yaw degrees, kind], leaning, mossed, its lettering worn; a mound before it.
function stone(b, k, [x, z, yawDeg, kind]) {
  const r = () => b.rand();
  const yaw = yawDeg * DEG;
  const lean = (r() - 0.5) * 0.35;
  const tilt = (r() - 0.3) * 0.25;
  b.push(x, 0, z, yaw, tilt, lean);
  const small = kind === 'small';
  const w = small ? 0.34 : 0.52;
  const h = small ? 0.42 : kind === 'square' ? 0.72 : 0.68;
  if (kind === 'cross') {
    b.box(0.13, 0.95, 0.11, k.stone, 0, 0.47, 0);
    b.box(0.5, 0.12, 0.11, k.stone, 0, 0.72, 0);
  } else {
    b.box(w, h, 0.11, k.stone, 0, h / 2, 0);
    if (kind === 'round' || kind === 'small') b.put(new THREE.CylinderGeometry(w / 2, w / 2, 0.11, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), k.stone, 0, h, 0);
    // The lettering, worn to lines: a name, the years.
    for (let i = 0; i < 3; i++) b.box(w * (0.55 - i * 0.12) * (0.8 + r() * 0.3), 0.022, 0.006, k.letters, 0, h - 0.14 - i * 0.1, 0.058);
  }
  // Moss up from the ground and lichen in patches.
  b.box(w + 0.02, 0.12 + r() * 0.1, 0.12, k.moss, 0, 0.06, 0);
  for (let i = 0; i < 3; i++) b.box(0.06 + r() * 0.08, 0.05 + r() * 0.06, 0.004, k.lichen, (r() - 0.5) * w * 0.8, 0.15 + r() * (h - 0.2), r() < 0.5 ? 0.057 : -0.057);
  b.box(w + 0.14, 0.06, 0.18, k.stoneDark, 0, 0.03, 0); // its foot
  b.pop();
  // The mound before it (its own frame unturned by the lean), long settled; dead flowers on one.
  b.push(x, 0, z, yaw);
  b.put(new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.75, 0.22, 1.6), k.mound, 0, 0, 0.95);
  for (let i = 0; i < 6; i++) b.box(0.02, 0.12 + r() * 0.12, 0.02, k.moundGrass, (r() - 0.5) * 0.7, 0.12, 0.3 + r() * 1.3, r() * 3, (r() - 0.5) * 0.6, 0);
  if (kind === 'small') for (let i = 0; i < 5; i++) b.box(0.012, 0.22, 0.012, k.flowersDead, (r() - 0.5) * 0.1, 0.1, 0.18, 0, 0.4 + r() * 0.5, (r() - 0.5) * 0.8);
  b.pop();
}
