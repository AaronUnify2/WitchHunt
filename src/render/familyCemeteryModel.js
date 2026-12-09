// The Pruitts' family plot (Nov 24, Aaron: "just a few headstones, no fences or anything like that ... a big dead
// tree in the center of the family cemetery, like a big dead tree"). Built in the clearing's own frame (its centre
// at the origin, unturned: x east, z north), one static mesh.
//  - Dec 9 (the Act One rework, Aaron's pick): a weeping willow in place of the dead oak (a graveyard tree). A short,
//    thick, leaning trunk; boughs arching up and out; a curtain of hanging fronds round it, down nearly to the
//    ground (config familyPlot.willow). Four nests high in its crown (willow.limbs) hold the Hanged's hearts (drawn by
//    encounters/FamilyPlot.js), and each Hanged's rope runs down from its heart. Pass 2 (Dec 9): the fronds are their
//    own mesh (fronds()): crossed ribbons that curve out from the crown and fall, tapering, dark at the top and paler
//    at the tips, swaying in a slow wind (update(t)).
//  - Six headstones round it (config familyPlot.stones): round-topped, a cross, a square one, a small one; leaning,
//    mossed, their lettering worn to lines; a low mound before each, and dead flowers on one.
// Returns { group, hearts: [{ x, y, z }] (each heart's nest, local; the ropes hang from them), canopy (metres: under
// the fronds), colliders: [{ x, z, r }], update(t) (the fronds' sway), dispose }.

import * as THREE from 'three';
import { SetBuilder } from './setBuilder.js';
import { bakeParts } from './propKit.js';

const DEG = Math.PI / 180;

export function buildFamilyCemetery(cfg, { weather = null } = {}) {
  const k = cfg.look.colors;
  const b = new SetBuilder({ colors: k }, null, 91);
  const hearts = willow(b, k, cfg.willow);
  const colliders = [{ x: 0, z: 0, r: cfg.willow.trunk[0] + 0.1 }];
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
  const fr = fronds(cfg.willow, k, 92);
  group.add(fr.mesh);
  return {
    group,
    hearts,
    canopy: cfg.willow.curtain[1],
    colliders,
    update: (t) => fr.update(t),
    dispose() {
      geometry.dispose();
      material.dispose();
      fr.dispose();
    },
  };
}

// A tapered branch from (x0, y0, z0) along a yaw (radians) and a rise (radians up from level), `len` long.
function branch(b, color, x0, y0, z0, yaw, rise, len, r0, r1, sides = 7) {
  const g = new THREE.CylinderGeometry(r1, r0, len, sides, 1, true).translate(0, len / 2, 0);
  b.push(x0, y0, z0, yaw, Math.PI / 2 - rise, 0);
  b.put(g, color);
  b.pop();
  const dx = Math.sin(yaw) * Math.cos(rise) * len;
  const dz = Math.cos(yaw) * Math.cos(rise) * len;
  return { x: x0 + dx, y: y0 + Math.sin(rise) * len, z: z0 + dz };
}

function willow(b, k, w) {
  const r = () => b.rand();
  const [rb, rt] = w.trunk;
  // The trunk: short, thick, leaning, ridged; roots flaring into the graves.
  b.push(0, 0, 0, 0, 0.06, -0.08);
  b.put(new THREE.CylinderGeometry(rt, rb, w.height + 0.1, 10, 1, true).translate(0, w.height / 2, 0), k.bark);
  b.pop();
  for (let i = 0; i < 16; i++) b.box(0.06, 0.4 + r() * 1.2, 0.04, r() < 0.5 ? k.barkDark : k.barkPale, Math.cos(i * 2.4) * rb * 0.95, 0.3 + r() * (w.height - 0.6), Math.sin(i * 2.4) * rb * 0.95, -i * 2.4, 0, (r() - 0.5) * 0.3);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r() * 0.4;
    branch(b, k.bark, Math.sin(a) * rb * 0.6, 0.3, Math.cos(a) * rb * 0.6, a, -0.45 - r() * 0.2, 1.2 + r() * 0.7, 0.26, 0.05);
  }
  const top = { x: 0.2, y: w.height, z: -0.15 };
  // The boughs: up and out from the top of the trunk, then arching over and down at their ends.
  for (let i = 0; i < w.boughs; i++) {
    const yaw = (i / w.boughs) * Math.PI * 2 + r() * 0.5;
    const up = branch(b, k.bark, top.x, top.y, top.z, yaw, 0.75 + r() * 0.25, 2.6 + r() * 0.8, rt * 0.7, 0.16);
    const over = branch(b, k.bark, up.x, up.y, up.z, yaw + (r() - 0.5) * 0.3, 0.05 + r() * 0.2, 1.6 + r() * 0.6, 0.16, 0.08);
    branch(b, k.barkDark, over.x, over.y, over.z, yaw + (r() - 0.5) * 0.4, -0.5, 1.4 + r() * 0.5, 0.08, 0.03, 5);
  }
  // The crown's dark mass over the boughs (the fronds hang round it: fronds()).
  b.put(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(w.curtain[1] * 0.78, 2.4, w.curtain[1] * 0.78), k.leafDark, 0, w.crown - 1.9, 0);
  // The hearts' nests: knotted wood high in the crown.
  const hearts = [];
  for (const L of w.limbs) {
    const yaw = L.yaw * DEG;
    const x = Math.sin(yaw) * L.reach;
    const z = Math.cos(yaw) * L.reach;
    b.put(new THREE.TorusGeometry(0.5, 0.09, 5, 10).rotateX(Math.PI / 2), k.barkDark, x, L.y - 0.45, z);
    // A knotted root down to it from the bough above, so it hangs from the tree.
    b.put(new THREE.CylinderGeometry(0.06, 0.1, 1.4, 5, 1, true), k.bark, x, L.y + 0.7, z);
    hearts.push({ x, y: L.y, z });
  }
  return hearts;
}

// Dec 9 (pass 2): the willow's curtain. Each frond two crossed ribbons (one across, one along its radius) that leave
// the crown curving outward and fall, narrowing, to a ragged tip; coloured dark at the top to pale at the tip, each a
// little its own. One mesh, both sides drawn; a slow wind sways the lower parts (the shader, by height).
function fronds(w, k, seed) {
  let r0 = seed * 9301 + 49297;
  const r = () => ((r0 = (r0 * 9301 + 49297) % 233280) / 233280);
  const segs = w.frondSegments ?? 5;
  const [c0, c1] = w.curtain;
  const pos = [];
  const col = [];
  const top = new THREE.Color(k.leafDark);
  const mid = new THREE.Color(k.leaf);
  const tip = new THREE.Color(k.leafPale);
  const c = new THREE.Color();
  for (let i = 0; i < w.strands; i++) {
    const a = r() * Math.PI * 2;
    const rr = c0 + (c1 - c0) * Math.sqrt(r());
    const outer = (rr - c0) / (c1 - c0);
    const y1 = w.crown - Math.pow(outer, 1.6) * 2.8 + r() * 0.3; // a dome: the outer fronds hang from lower down
    const y0 = w.hem[0] + (1 - outer) * (w.hem[1] - w.hem[0]) + r() * 0.5;
    const len = Math.max(0.6, y1 - y0);
    const ox = Math.sin(a);
    const oz = Math.cos(a);
    const out = 0.25 + r() * 0.35; // how far it bellies out as it falls
    const w0 = 0.1 + r() * 0.08;
    const jitter = 0.85 + r() * 0.3;
    // The spine: out from the crown, then down; the points down it.
    const pts = [];
    for (let j = 0; j <= segs; j++) {
      const s = j / segs;
      const o = rr + out * Math.sin(Math.min(1, s * 1.6) * Math.PI * 0.5);
      pts.push({ x: ox * o, y: y1 - len * s, z: oz * o, s });
    }
    for (const across of [true, false]) {
      // Across: tangent to the ring; along: the radius.
      const ax = across ? oz : ox;
      const az = across ? -ox : oz;
      for (let j = 0; j < segs; j++) {
        const p = pts[j];
        const q = pts[j + 1];
        const wp = w0 * (1 - p.s * 0.65) * (j % 2 ? 1.12 : 0.9);
        const wq = w0 * (1 - q.s * 0.65) * ((j + 1) % 2 ? 1.12 : 0.9) * (j + 1 === segs ? 0.25 : 1);
        const quad = [
          [p.x - ax * wp, p.y, p.z - az * wp, p.s],
          [p.x + ax * wp, p.y, p.z + az * wp, p.s],
          [q.x + ax * wq, q.y, q.z + az * wq, q.s],
          [p.x - ax * wp, p.y, p.z - az * wp, p.s],
          [q.x + ax * wq, q.y, q.z + az * wq, q.s],
          [q.x - ax * wq, q.y, q.z - az * wq, q.s],
        ];
        for (const [x, y, z, sv] of quad) {
          pos.push(x, y, z);
          if (sv < 0.5) c.copy(top).lerp(mid, sv * 2);
          else c.copy(mid).lerp(tip, (sv - 0.5) * 2);
          col.push(c.r * jitter, c.g * jitter, c.b * jitter);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const uniforms = { uTime: { value: 0 }, uCrown: { value: w.crown }, uSway: { value: w.sway ?? 0.14 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uCrown;\nuniform float uSway;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float droop = clamp((uCrown - position.y) / 6.0, 0.0, 1.0);
        float ph = uTime * 0.7 + position.x * 0.35 + position.z * 0.27;
        transformed.x += sin(ph) * uSway * droop * droop;
        transformed.z += cos(ph * 0.8 + 1.3) * uSway * 0.7 * droop * droop;`,
      );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'willowFronds';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return {
    mesh,
    update(t) {
      uniforms.uTime.value = t;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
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
